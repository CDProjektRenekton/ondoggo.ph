// Page view counter for the admin traffic report.
//
// Privacy: no cookies, nothing stored in the browser, and no IP address is
// stored. A visitor is counted by hashing (today's random salt + IP + browser
// string); the salt is deleted the next day, so the hash can't be reversed or
// linked to the same person on another day. Bots and admin pages are skipped.

import { createHash, randomBytes } from "node:crypto";
import { dbConfigured, one, q } from "@/lib/server/db";
import { clientIp, deviceOf, isBot } from "@/lib/server/request";

export const runtime = "nodejs";

const done = () => new Response(null, { status: 204 });

let salt: { day: string; value: string } | null = null;
async function todaysSalt() {
  const day = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10); // Manila date
  if (salt?.day === day) return salt.value;
  await q("insert into visit_salts (day, salt) values ($1, $2) on conflict (day) do nothing", [day, randomBytes(16).toString("hex")]);
  await q("delete from visit_salts where day < $1", [day]);
  const row = await one<{ salt: string }>("select salt from visit_salts where day = $1", [day]);
  salt = { day, value: row!.salt };
  return salt.value;
}

function cleanPath(p: unknown) {
  if (typeof p !== "string" || !p.startsWith("/") || p.startsWith("//") || p.length > 200) return null;
  const path = p.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (/^\/(admin|api|_next)(\/|$)/.test(path)) return null;
  return path;
}

function referrerHost(r: unknown, ownHost: string) {
  if (typeof r !== "string" || !r) return null;
  try {
    const host = new URL(r).hostname.replace(/^www\./, "").toLowerCase();
    return host && host !== ownHost.replace(/^www\./, "") ? host.slice(0, 120) : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const h = request.headers;
  const ua = h.get("user-agent") ?? "";
  // only this site's own pages may report views
  if (h.get("sec-fetch-site") && h.get("sec-fetch-site") !== "same-origin") return done();
  if (isBot(ua) || !dbConfigured()) return done();

  let body: { p?: unknown; r?: unknown };
  try {
    body = JSON.parse((await request.text()).slice(0, 2000));
  } catch {
    return done();
  }
  const path = cleanPath(body.p);
  if (!path) return done();

  try {
    const host = (h.get("host") ?? "").split(":")[0].toLowerCase();
    const visitor = createHash("sha256")
      .update(`${await todaysSalt()}|${clientIp(h)}|${ua}|${host}`)
      .digest("base64url")
      .slice(0, 22);
    const country = h.get("x-vercel-ip-country");
    await q("insert into page_views (path, visitor, referrer, device, country) values ($1, $2, $3, $4, $5)", [
      path,
      visitor,
      referrerHost(body.r, host),
      deviceOf(ua),
      country && /^[A-Z]{2}$/.test(country) ? country : null,
    ]);
    // keep about 13 months of traffic; trim now and then
    if (Math.random() < 0.01) await q("delete from page_views where at < now() - interval '400 days'");
  } catch (e) {
    console.error("[views] could not record", e);
  }
  return done();
}
