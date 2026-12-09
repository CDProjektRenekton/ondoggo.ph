"use server";

// Changes an admin can make. Each action checks the session itself, validates
// its input, and writes an entry to the activity log.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { one, q } from "@/lib/server/db";
import { audit } from "@/lib/server/audit";
import { requestMeta, requestOrigin, requireAdmin } from "@/lib/server/auth";
import { hashPassword, hashRecoveryCode, newRecoveryCodes, newToken, passwordProblem, sha256, verifyPassword } from "@/lib/server/crypto";
import { notifyAdmin } from "@/lib/server/notify";
import { NEXT_STATUS, ORDER_STATUSES, SOLD, STATUS_LABEL, type FormState, type OrderStatus } from "@/lib/admin-types";
import { esc } from "@/lib/mail";

const done = () => revalidatePath("/admin", "layout");

// ── orders ──

const StatusChange = z.object({
  id: z.string().regex(/^ODG-\d{6}-[0-9A-F]{6}$/),
  from: z.enum(ORDER_STATUSES),
  to: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(300).optional(),
});

export async function updateOrderStatus(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireAdmin();
  const parsed = StatusChange.safeParse({ id: form.get("id"), from: form.get("from"), to: form.get("to"), note: form.get("note") || undefined });
  if (!parsed.success) return { error: "Pick a new status." };
  const { id, from, to, note } = parsed.data;
  if (!NEXT_STATUS[from].includes(to)) return { error: `An order can't go from ${STATUS_LABEL[from]} to ${STATUS_LABEL[to]}.` };

  const soldList = SOLD.map((x) => `'${x}'`).join(", ");
  // one statement: the status and its history entry change together, and only
  // if nobody changed the order in the meantime
  const updated = await one(
    `with u as (
       update orders set status = $3::text, updated_at = now(),
              paid_at = case when $3::text in (${soldList}) then coalesce(paid_at, now()) else null end
        where id = $1 and status = $2 returning id
     )
     insert into order_events (order_id, admin_id, actor, from_status, to_status, note)
     select id, $4, $5, $2, $3::text, $6 from u returning order_id`,
    [id, from, to, s.admin.id, s.admin.email, note ?? null],
  );
  if (!updated) {
    done();
    return { error: "This order was changed by someone else a moment ago. The page now shows its latest status." };
  }
  const { ip } = await requestMeta();
  await audit({ adminId: s.admin.id, actor: s.admin.email, action: "order.status", target: id, ip, detail: { from, to, note: note ?? null } });
  done();
  return { ok: `Marked as ${STATUS_LABEL[to as OrderStatus].toLowerCase()}.` };
}

// ── messages ──

export async function setMessageHandled(form: FormData) {
  const s = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const handled = form.get("handled") === "1";
  if (!/^\d{1,12}$/.test(id)) return;
  const row = await one(
    handled
      ? "update contact_messages set handled_at = now(), handled_by = $2 where id = $1 and handled_at is null returning id"
      : "update contact_messages set handled_at = null, handled_by = null where id = $1 and handled_at is not null returning id",
    handled ? [id, s.admin.id] : [id],
  );
  if (row) {
    const { ip } = await requestMeta();
    await audit({ adminId: s.admin.id, actor: s.admin.email, action: handled ? "message.handled" : "message.reopened", target: id, ip });
  }
  done();
}

// ── team ──

const Invite = z.object({
  name: z.string().trim().min(2, "Enter their name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(160),
});

export async function inviteAdmin(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireAdmin();
  const values = { name: String(form.get("name") ?? "").slice(0, 80), email: String(form.get("email") ?? "").slice(0, 160) };
  const parsed = Invite.safeParse(values);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return { values, fields };
  }
  const { name, email } = parsed.data;
  if (await one("select 1 from admins where email = $1", [email])) return { values, fields: { email: "This person already has an admin account." } };

  const token = newToken();
  await q("delete from admin_invites where email = $1 and used_at is null", [email]);
  await q("insert into admin_invites (id, email, name, created_by, expires_at) values ($1, $2, $3, $4, now() + interval '48 hours')", [
    sha256(token),
    email,
    name,
    s.admin.id,
  ]);
  const link = `${await requestOrigin()}/admin/invite/${token}`;
  const { ip } = await requestMeta();
  await audit({ adminId: s.admin.id, actor: s.admin.email, action: "admin.invited", target: email, ip });
  const emailed = await notifyAdmin(
    email,
    "You're invited to the OnDogGo admin",
    `<p style="margin:0 0 12px">${esc(s.admin.name)} invited you to help run the OnDogGo shop.</p>
<p style="margin:0 0 16px"><a href="${esc(link)}" style="display:inline-block;background:#761c29;color:#fff;padding:12px 18px;border-radius:999px;text-decoration:none">Create your admin account</a></p>
<p style="margin:0;color:#6b4a50;font-size:13px">The link works once and expires in 48 hours. You'll set a password and connect an authenticator app.</p>`,
    `${s.admin.name} invited you to the OnDogGo admin. Create your account (link works once, expires in 48 hours): ${link}`,
  );
  done();
  return {
    ok: emailed ? `Invitation emailed to ${email}. You can also send them this link privately:` : `Send ${name} this link privately (it isn't emailed because email isn't set up):`,
    link,
  };
}

export async function revokeInvite(form: FormData) {
  const s = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const row = await one<{ email: string }>("delete from admin_invites where id = $1 and used_at is null returning email", [id]);
  if (row) {
    const { ip } = await requestMeta();
    await audit({ adminId: s.admin.id, actor: s.admin.email, action: "admin.invite_revoked", target: row.email, ip });
  }
  done();
}

export async function setAdminDisabled(form: FormData) {
  const s = await requireAdmin();
  const id = Number(form.get("id"));
  const disable = form.get("disable") === "1";
  if (!Number.isInteger(id) || id === s.admin.id) return;
  const row = await one<{ email: string }>(
    disable
      ? `update admins set disabled_at = now() where id = $1 and disabled_at is null
           and (select count(*) from admins where disabled_at is null) > 1 returning email`
      : "update admins set disabled_at = null, failed_attempts = 0, locked_until = null where id = $1 and disabled_at is not null returning email",
    [id],
  );
  if (row) {
    if (disable) await q("delete from admin_sessions where admin_id = $1", [id]);
    const { ip } = await requestMeta();
    await audit({ adminId: s.admin.id, actor: s.admin.email, action: disable ? "admin.disabled" : "admin.enabled", target: row.email, ip });
  }
  done();
}

/** For a teammate who lost their phone and recovery codes: they set up 2FA again at their next sign-in. */
export async function resetAdminMfa(form: FormData) {
  const s = await requireAdmin();
  const id = Number(form.get("id"));
  if (!Number.isInteger(id) || id === s.admin.id) return;
  const row = await one<{ email: string }>(
    "update admins set totp_enabled = false, totp_secret = null, totp_last_step = 0, recovery_codes = '[]' where id = $1 returning email",
    [id],
  );
  if (row) {
    await q("delete from admin_sessions where admin_id = $1", [id]);
    const { ip } = await requestMeta();
    await audit({ adminId: s.admin.id, actor: s.admin.email, action: "admin.mfa_reset", target: row.email, ip });
    await notifyAdmin(
      row.email,
      "Your OnDogGo admin 2FA was reset",
      `<p style="margin:0">${esc(s.admin.name)} reset two-step sign-in on your admin account. You'll connect your authenticator app again the next time you sign in. If you didn't ask for this, tell them right away.</p>`,
      `${s.admin.name} reset two-step sign-in on your OnDogGo admin account. You'll set it up again at your next sign-in.`,
    );
  }
  done();
}

// ── your own account ──

export async function revokeSession(form: FormData) {
  const s = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const all = form.get("all") === "1";
  const removed = all
    ? await q("delete from admin_sessions where admin_id = $1 and id <> $2 returning id", [s.admin.id, s.id])
    : await q("delete from admin_sessions where admin_id = $1 and id = $2 and id <> $3 returning id", [s.admin.id, id, s.id]);
  if (removed.length) {
    const { ip } = await requestMeta();
    await audit({ adminId: s.admin.id, actor: s.admin.email, action: "session.revoked", ip, detail: { count: removed.length } });
  }
  done();
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireAdmin();
  const current = String(form.get("current") ?? "").slice(0, 200);
  const next = String(form.get("password") ?? "").slice(0, 200);
  const confirm = String(form.get("confirm") ?? "").slice(0, 200);
  const row = await one<{ password_hash: string }>("select password_hash from admins where id = $1", [s.admin.id]);
  if (!row || !(await verifyPassword(current, row.password_hash))) return { fields: { current: "That's not your current password." } };
  const weak = passwordProblem(next, s.admin.email, s.admin.name);
  if (weak) return { fields: { password: weak } };
  if (next === current) return { fields: { password: "Choose a password you haven't used here before." } };
  if (next !== confirm) return { fields: { confirm: "The two passwords don't match." } };

  await q("update admins set password_hash = $2, password_changed_at = now() where id = $1", [s.admin.id, await hashPassword(next)]);
  // everywhere else is signed out; this browser stays signed in
  await q("delete from admin_sessions where admin_id = $1 and id <> $2", [s.admin.id, s.id]);
  const { ip } = await requestMeta();
  await audit({ adminId: s.admin.id, actor: s.admin.email, action: "password.changed", ip });
  await notifyAdmin(
    s.admin.email,
    "Your OnDogGo admin password was changed",
    `<p style="margin:0">Your admin password was just changed and other devices were signed out. If this wasn't you, contact the other admins right away.</p>`,
    "Your OnDogGo admin password was just changed and other devices were signed out. If this wasn't you, contact the other admins right away.",
  );
  done();
  return { ok: "Password changed. Other devices were signed out." };
}

export async function regenerateRecoveryCodes(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireAdmin();
  const row = await one<{ password_hash: string }>("select password_hash from admins where id = $1", [s.admin.id]);
  if (!row || !(await verifyPassword(String(form.get("current") ?? "").slice(0, 200), row.password_hash)))
    return { fields: { current: "That's not your current password." } };
  const codes = newRecoveryCodes();
  await q("update admins set recovery_codes = $2::jsonb where id = $1", [s.admin.id, JSON.stringify(codes.map(hashRecoveryCode))]);
  const { ip } = await requestMeta();
  await audit({ adminId: s.admin.id, actor: s.admin.email, action: "mfa.recovery_regenerated", ip });
  done();
  return { codes };
}
