import { z } from "zod";
import { SITE } from "@/lib/site";
import { esc, letter, mailConfigured, mailFrom, notifyTo, transport } from "@/lib/mail";
import { markMessageEmailed, saveMessage } from "@/lib/server/records";

export const runtime = "nodejs";

const Message = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(80),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(120),
  message: z.string().trim().min(5, "Please write a short message.").max(2000),
  company: z.string().max(0).optional(),
});

const bad = (status: number, error: string, fields?: Record<string, string>) => Response.json({ ok: false, error, fields }, { status });

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return bad(400, "We could not read that message.");
  }
  const parsed = Message.safeParse(body);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[issue.path.join(".")] ??= issue.message;
    if (fields.company !== undefined) return Response.json({ ok: true });
    return bad(422, "Please check the highlighted fields.", fields);
  }
  const m = parsed.data;

  if (!mailConfigured() && process.env.NODE_ENV === "production") return bad(503, `Messages are not set up yet. Please email us at ${SITE.email}.`);
  const savedId = await saveMessage({ name: m.name, email: m.email, message: m.message });

  if (!mailConfigured()) {
    console.info(`[contact] SMTP not configured; message from ${m.email} not sent.`);
    return Response.json({ ok: true, emailed: false });
  }

  try {
    await transport().sendMail({
      from: mailFrom(),
      to: notifyTo(),
      replyTo: m.email,
      subject: `Message from ${m.name} via ondoggo.ph`,
      text: `${m.name} <${m.email}>\n\n${m.message}`,
      html: letter(`Message from ${esc(m.name)}`, `<p style="margin:0 0 12px"><a href="mailto:${esc(m.email)}">${esc(m.email)}</a></p><p style="white-space:pre-wrap;margin:0">${esc(m.message)}</p>`),
    });
  } catch (e) {
    console.error("[contact] send failed", e);
    if (savedId) return Response.json({ ok: true, emailed: false });
    return bad(502, `We could not send that just now. Please email us at ${SITE.email}.`);
  }
  if (savedId) await markMessageEmailed(savedId);
  return Response.json({ ok: true, emailed: true });
}
