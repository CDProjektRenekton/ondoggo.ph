"use server";

// Sign-in, 2FA, first-admin setup and invitations. Each action re-checks
// everything itself: these are public endpoints, whatever page calls them.

import { redirect } from "next/navigation";
import { z } from "zod";
import { one, q } from "@/lib/server/db";
import { audit } from "@/lib/server/audit";
import {
  LIMITS,
  adminReady,
  countFailure,
  endSession,
  networkThrottled,
  readSession,
  requestMeta,
  safeNext,
  startSession,
} from "@/lib/server/auth";
import {
  burnPasswordCheck,
  checkTotp,
  hashPassword,
  hashRecoveryCode,
  newRecoveryCodes,
  passwordProblem,
  safeEqual,
  sha256,
  unseal,
  verifyPassword,
} from "@/lib/server/crypto";
import { notifyAdmin } from "@/lib/server/notify";
import { browserOf } from "@/lib/server/request";
import { esc } from "@/lib/mail";
import type { FormState } from "@/lib/admin-types";

const WRONG = "That email and password don't match an admin account.";
const TOO_MANY = `Too many attempts. For your security, please wait ${LIMITS.lockMinutes} minutes and try again.`;
const NOT_READY = "Admin sign-in isn't set up on this deployment yet.";

const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(160);
const str = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").slice(0, max);

async function notifyLocked(to: string, ip: string) {
  await notifyAdmin(
    to,
    "Your OnDogGo admin account was locked",
    `<p style="margin:0 0 12px">After ${LIMITS.accountAttempts} wrong sign-in attempts (network ${esc(ip)}), your admin account is locked for ${LIMITS.lockMinutes} minutes.</p>
<p style="margin:0">If this wasn't you, sign in afterwards and change your password under Account.</p>`,
    `Your OnDogGo admin account was locked for ${LIMITS.lockMinutes} minutes after ${LIMITS.accountAttempts} wrong attempts (network ${ip}). If this wasn't you, change your password.`,
  );
}

// ── step 1: email and password ──

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  if (!adminReady()) return { error: NOT_READY };
  const values = { email: str(form.get("email"), 160) };
  const parsed = email.safeParse(form.get("email"));
  const password = str(form.get("password"));
  if (!parsed.success || !password) return { error: "Enter your email and password.", values };
  const address = parsed.data;
  const { ip } = await requestMeta();

  if (await networkThrottled(ip)) {
    await audit({ actor: address, action: "login.blocked", ip, detail: { reason: "too many attempts from this network" } });
    return { error: TOO_MANY, values };
  }

  const admin = await one<{ id: number; password_hash: string; totp_enabled: boolean; locked_until: string | null; disabled_at: string | null }>(
    "select id, password_hash, totp_enabled, locked_until, disabled_at from admins where email = $1",
    [address],
  );

  if (!admin || admin.disabled_at) {
    await burnPasswordCheck(password);
    await audit({ adminId: admin?.id, actor: address, action: "login.failed", ip, detail: { reason: admin ? "account disabled" : "no such account" } });
    return { error: WRONG, values };
  }
  if (admin.locked_until && new Date(admin.locked_until).getTime() > Date.now()) {
    await burnPasswordCheck(password);
    await audit({ adminId: admin.id, actor: address, action: "login.blocked", ip, detail: { reason: "account locked" } });
    return { error: TOO_MANY, values };
  }
  if (!(await verifyPassword(password, admin.password_hash))) {
    const locked = await countFailure(admin.id);
    await audit({ adminId: admin.id, actor: address, action: locked ? "login.locked" : "login.failed", ip, detail: { reason: "wrong password" } });
    if (locked) await notifyLocked(address, ip);
    return { error: locked ? TOO_MANY : WRONG, values };
  }

  await q("delete from admin_sessions where expires_at < now()");
  if (!admin.totp_enabled) {
    await startSession(admin.id, "enroll");
    redirect("/admin/enroll");
  }
  await startSession(admin.id, "mfa");
  redirect(`/admin/login/verify?next=${encodeURIComponent(safeNext(form.get("next")))}`);
}

// ── step 2: authenticator code or recovery code ──

export async function verifyCode(_: FormState, form: FormData): Promise<FormState> {
  const s = await readSession();
  if (!s || s.stage !== "mfa") redirect("/admin/login?expired=1");
  const code = str(form.get("code"), 40).trim();
  const { ip, ua } = await requestMeta();
  if (await networkThrottled(ip)) return { error: TOO_MANY };

  const admin = await one<{ id: number; email: string; totp_secret: string; totp_last_step: string | number; locked_until: string | null }>(
    "select id, email, totp_secret, totp_last_step, locked_until from admins where id = $1",
    [s.admin.id],
  );
  if (!admin) redirect("/admin/login");
  if (admin.locked_until && new Date(admin.locked_until).getTime() > Date.now()) return { error: TOO_MANY };

  let method: "authenticator" | "recovery code" | null = null;
  let remaining = 0;
  if (/^\d{3}\s?\d{3}$/.test(code)) {
    const step = checkTotp(unseal(admin.totp_secret), code, Number(admin.totp_last_step));
    // storing the step atomically means the same code can't be used twice
    if (step !== null && (await one("update admins set totp_last_step = $2 where id = $1 and totp_last_step < $2 returning id", [admin.id, step])))
      method = "authenticator";
  } else if (code.replace(/[^a-z0-9]/gi, "").length === 10) {
    const row = await one<{ remaining: number }>(
      "update admins set recovery_codes = recovery_codes - $2 where id = $1 and recovery_codes ? $2 returning jsonb_array_length(recovery_codes) as remaining",
      [admin.id, hashRecoveryCode(code)],
    );
    if (row) {
      method = "recovery code";
      remaining = row.remaining;
    }
  }

  if (!method) {
    const locked = await countFailure(admin.id);
    await audit({ adminId: admin.id, actor: admin.email, action: locked ? "login.locked" : "mfa.failed", ip, detail: { reason: "wrong code" } });
    if (locked) {
      await endSession();
      await notifyLocked(admin.email, ip);
      return { error: TOO_MANY };
    }
    return { error: "That code didn't work. Codes change every 30 seconds; try the newest one." };
  }

  await q("update admins set failed_attempts = 0, locked_until = null, last_login_at = now() where id = $1", [admin.id]);
  // a fresh token after 2FA, so a token seen before sign-in is worthless afterwards
  await q("delete from admin_sessions where id = $1", [s.id]);
  await startSession(admin.id, "full");
  await audit({ adminId: admin.id, actor: admin.email, action: "login.success", ip, detail: { method, browser: browserOf(ua) } });
  if (method === "recovery code") await audit({ adminId: admin.id, actor: admin.email, action: "mfa.recovery_used", ip, detail: { remaining } });
  redirect(safeNext(form.get("next")));
}

// ── first admin account, guarded by ADMIN_SETUP_TOKEN ──

const NewAccount = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  password: z.string().max(200),
  confirm: z.string().max(200),
});

function accountProblems(form: FormData, address: string): { fields: Record<string, string> } | { name: string; password: string } {
  const parsed = NewAccount.safeParse({ name: form.get("name"), password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return { fields: { name: parsed.error.issues[0]?.message ?? "Check this field." } };
  const { name, password, confirm } = parsed.data;
  const weak = passwordProblem(password, address, name);
  if (weak) return { fields: { password: weak } };
  if (password !== confirm) return { fields: { confirm: "The two passwords don't match." } };
  return { name, password };
}

export async function setupFirstAdmin(_: FormState, form: FormData): Promise<FormState> {
  if (!adminReady()) return { error: NOT_READY };
  const expected = process.env.ADMIN_SETUP_TOKEN ?? "";
  if (expected.length < 16) return { error: "Set ADMIN_SETUP_TOKEN (16+ characters) in the environment first." };
  const values = { name: str(form.get("name"), 80), email: str(form.get("email"), 160) };
  const { ip } = await requestMeta();
  if (await networkThrottled(ip)) return { error: TOO_MANY, values };

  if (!safeEqual(str(form.get("token")), expected)) {
    await audit({ actor: values.email || "unknown", action: "setup.failed", ip });
    return { error: "That setup key isn't right.", values, fields: { token: "Copy ADMIN_SETUP_TOKEN exactly as it is in Vercel." } };
  }
  const parsedEmail = email.safeParse(form.get("email"));
  if (!parsedEmail.success) return { values, fields: { email: "Enter a valid email address." } };
  const account = accountProblems(form, parsedEmail.data);
  if ("fields" in account) return { values, fields: account.fields };

  const row = await one<{ id: number }>(
    "insert into admins (email, name, password_hash) select $1, $2, $3 where not exists (select 1 from admins) returning id",
    [parsedEmail.data, account.name, await hashPassword(account.password)],
  );
  if (!row) return { error: "An admin account already exists. Please sign in instead." };
  await audit({ adminId: row.id, actor: parsedEmail.data, action: "admin.created", target: parsedEmail.data, ip, detail: { via: "setup key" } });
  await startSession(row.id, "enroll");
  redirect("/admin/enroll");
}

// ── accepting an invitation from another admin ──

export async function acceptInvite(_: FormState, form: FormData): Promise<FormState> {
  if (!adminReady()) return { error: NOT_READY };
  const token = str(form.get("token"), 100);
  const values = { name: str(form.get("name"), 80) };
  const invite = await one<{ email: string; created_by: number | null }>(
    "select email, created_by from admin_invites where id = $1 and used_at is null and expires_at > now()",
    [sha256(token)],
  );
  if (!invite) return { error: "This invitation has expired or was already used. Ask an admin for a new one." };
  if (await one("select 1 from admins where email = $1", [invite.email])) return { error: "An account with this email already exists. Please sign in." };
  const account = accountProblems(form, invite.email);
  if ("fields" in account) return { values, fields: account.fields };

  // using the invite and creating the account happen together, so a link works once
  const row = await one<{ id: number }>(
    `with used as (
       update admin_invites set used_at = now() where id = $1 and used_at is null and expires_at > now() returning email, created_by
     )
     insert into admins (email, name, password_hash, created_by)
     select email, $2, $3, created_by from used
     on conflict (email) do nothing
     returning id`,
    [sha256(token), account.name, await hashPassword(account.password)],
  );
  if (!row) return { error: "This invitation has expired or was already used. Ask an admin for a new one." };
  const { ip } = await requestMeta();
  await audit({ adminId: row.id, actor: invite.email, action: "admin.created", target: invite.email, ip, detail: { via: "invitation", invitedBy: invite.created_by } });
  await startSession(row.id, "enroll");
  redirect("/admin/enroll");
}

// ── turning on 2FA ──

export async function confirmEnroll(_: FormState, form: FormData): Promise<FormState> {
  const s = await readSession();
  if (!s || s.stage !== "enroll") redirect("/admin/login?expired=1");
  const { ip, ua } = await requestMeta();
  if (await networkThrottled(ip)) return { error: TOO_MANY };
  const admin = await one<{ totp_secret: string | null; totp_enabled: boolean }>("select totp_secret, totp_enabled from admins where id = $1", [s.admin.id]);
  if (!admin?.totp_secret || admin.totp_enabled) redirect("/admin/login");

  const step = checkTotp(unseal(admin.totp_secret), str(form.get("code"), 20), 0);
  if (step === null) {
    await audit({ adminId: s.admin.id, actor: s.admin.email, action: "mfa.failed", ip, detail: { during: "2FA setup" } });
    return { error: "That code didn't match. Check that your phone's clock is set automatically, then try the newest code." };
  }

  const codes = newRecoveryCodes();
  const updated = await one(
    `update admins set totp_enabled = true, totp_last_step = $2, recovery_codes = $3::jsonb, failed_attempts = 0, locked_until = null, last_login_at = now()
      where id = $1 and not totp_enabled returning id`,
    [s.admin.id, step, JSON.stringify(codes.map(hashRecoveryCode))],
  );
  if (!updated) redirect("/admin/login");
  // this browser moves on to "confirmed"; any other half-finished sign-in for the account ends
  await q("update admin_sessions set stage = 'confirmed' where id = $1", [s.id]);
  await q("delete from admin_sessions where admin_id = $1 and id <> $2", [s.admin.id, s.id]);
  await audit({ adminId: s.admin.id, actor: s.admin.email, action: "mfa.enrolled", ip, detail: { browser: browserOf(ua) } });
  // the cookie stays as it is here, so the page keeps showing the recovery codes
  return { codes };
}

/** "Continue" after saving recovery codes: the confirmed session becomes a full one. */
export async function finishEnroll() {
  const s = await readSession();
  if (!s || s.stage !== "confirmed" || !s.admin.totpEnabled) redirect("/admin/login");
  const { ip, ua } = await requestMeta();
  await q("delete from admin_sessions where id = $1", [s.id]);
  await startSession(s.admin.id, "full");
  await audit({ adminId: s.admin.id, actor: s.admin.email, action: "login.success", ip, detail: { method: "2FA setup", browser: browserOf(ua) } });
  redirect("/admin");
}

export async function signOut() {
  const s = await readSession();
  await endSession();
  if (s) {
    const { ip } = await requestMeta();
    await audit({ adminId: s.admin.id, actor: s.admin.email, action: "logout", ip });
  }
  redirect("/admin/login?signed-out=1");
}
