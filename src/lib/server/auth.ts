// Admin sessions and the authorization check every admin page and action runs.
//
// How a sign-in works:
//   1. email + password      → a short "mfa" session (10 min) that can only reach the code step
//   2. 6-digit code (or a recovery code) → the "mfa" session is thrown away and a new "full" one starts
// Accounts without 2FA yet get an "enroll" session that can only reach the 2FA setup page;
// once the first code is confirmed it becomes "confirmed" (recovery codes on screen), and
// "Continue" swaps it for a full session.
//
// The browser only holds a random token in an httpOnly, SameSite=Strict cookie
// (Secure and __Host- prefixed in production). The database stores its SHA-256,
// so a leaked database can't be used to sign in. Sessions end after 30 minutes
// of inactivity or 12 hours in total, whichever comes first.

import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { dbConfigured, one, q } from "./db";
import { adminSecretConfigured, newToken, sha256 } from "./crypto";
import { browserOf, clientIp, maskIp } from "./request";

const prod = process.env.NODE_ENV === "production";

export const SESSION = {
  cookie: prod ? "__Host-odg_admin" : "odg_admin",
  idleMinutes: 30,
  maxHours: 12,
  pendingMinutes: 10,
};

export const LIMITS = {
  /** failed password or code attempts before an account is locked */
  accountAttempts: 5,
  lockMinutes: 15,
  /** failed attempts from one network (any account) per 15 minutes */
  networkAttempts: 20,
};

export type Stage = "mfa" | "enroll" | "confirmed" | "full";
export type AdminUser = { id: number; email: string; name: string; totpEnabled: boolean };
export type Session = { id: string; stage: Stage; admin: AdminUser; createdAt: Date };

/** Admin sign-in needs a database and, on Vercel, ADMIN_SECRET. */
export const adminReady = () => dbConfigured() && adminSecretConfigured();

export async function requestMeta() {
  const h = await headers();
  return { ip: maskIp(clientIp(h)), ua: (h.get("user-agent") ?? "").slice(0, 400) };
}

/** The address the admin is using right now (the Vercel URL or your own domain). */
export async function requestOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const cookieOptions = (expires: Date) => ({ httpOnly: true, secure: prod, sameSite: "strict" as const, path: "/", expires });

export async function startSession(adminId: number, stage: Stage) {
  const token = newToken();
  const { ip, ua } = await requestMeta();
  const minutes = stage === "full" ? SESSION.maxHours * 60 : SESSION.pendingMinutes;
  const expires = new Date(Date.now() + minutes * 60_000);
  await q("insert into admin_sessions (id, admin_id, stage, expires_at, ip, user_agent) values ($1, $2, $3, $4, $5, $6)", [
    sha256(token),
    adminId,
    stage,
    expires.toISOString(),
    ip,
    browserOf(ua),
  ]);
  (await cookies()).set(SESSION.cookie, token, cookieOptions(expires));
}

/** The current session, checked against the database once per request. */
export const readSession = cache(async (): Promise<Session | null> => {
  if (!adminReady()) return null;
  const token = (await cookies()).get(SESSION.cookie)?.value;
  if (!token || token.length > 128) return null;
  const row = await one<{
    id: string;
    stage: Stage;
    created_at: string;
    last_seen_at: string;
    admin_id: number;
    email: string;
    name: string;
    totp_enabled: boolean;
  }>(
    `select s.id, s.stage, s.created_at, s.last_seen_at, a.id as admin_id, a.email, a.name, a.totp_enabled
       from admin_sessions s join admins a on a.id = s.admin_id
      where s.id = $1 and s.expires_at > now() and a.disabled_at is null
        and (s.stage <> 'full' or (a.totp_enabled and s.last_seen_at > now() - $2::int * interval '1 minute'))`,
    [sha256(token), SESSION.idleMinutes],
  );
  if (!row) return null;
  if (row.stage === "full" && Date.now() - new Date(row.last_seen_at).getTime() > 60_000) {
    await q("update admin_sessions set last_seen_at = now() where id = $1", [row.id]);
  }
  return {
    id: row.id,
    stage: row.stage,
    createdAt: new Date(row.created_at),
    admin: { id: row.admin_id, email: row.email, name: row.name, totpEnabled: row.totp_enabled },
  };
});

/** Every admin page and action calls this first. Anything less than a full, 2FA-verified session goes back to sign-in. */
export async function requireAdmin(): Promise<Session & { stage: "full" }> {
  const s = await readSession();
  if (!s || s.stage !== "full") redirect("/admin/login");
  return s as Session & { stage: "full" };
}

export async function requireStage(...stages: Exclude<Stage, "full">[]) {
  const s = await readSession();
  if (!s || !stages.includes(s.stage as Exclude<Stage, "full">)) redirect("/admin/login");
  return s;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION.cookie)?.value;
  if (token) await q("delete from admin_sessions where id = $1", [sha256(token)]).catch(() => {});
  jar.set(SESSION.cookie, "", { ...cookieOptions(new Date(0)), maxAge: 0 });
}

/** Too many failed attempts from this network in the last 15 minutes? */
export async function networkThrottled(ip: string) {
  const row = await one<{ n: number }>(
    `select count(*)::int as n from audit_log
      where ip = $1 and at > now() - interval '15 minutes' and action in ('login.failed', 'login.locked', 'mfa.failed', 'setup.failed')`,
    [ip],
  );
  return (row?.n ?? 0) >= LIMITS.networkAttempts;
}

/** Counts a failed attempt; every 5th locks the account for 15 minutes. Returns true when this one locked it. */
export async function countFailure(adminId: number) {
  const row = await one<{ failed_attempts: number }>(
    `update admins
        set failed_attempts = failed_attempts + 1,
            locked_until = case when (failed_attempts + 1) % $2 = 0 then now() + $3::int * interval '1 minute' else locked_until end
      where id = $1
  returning failed_attempts`,
    [adminId, LIMITS.accountAttempts, LIMITS.lockMinutes],
  );
  return (row?.failed_attempts ?? 0) % LIMITS.accountAttempts === 0;
}

/** Only same-site /admin paths are allowed as a post-sign-in destination. */
export function safeNext(next: unknown) {
  const s = typeof next === "string" ? next : "";
  return /^\/admin(?:\/[A-Za-z0-9\-_/]*)?(?:\?[A-Za-z0-9=&\-_%]*)?$/.test(s) && !s.startsWith("/admin/login") ? s : "/admin";
}
