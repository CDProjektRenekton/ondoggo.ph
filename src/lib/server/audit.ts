// The admin activity log. Every sign-in, failed attempt and admin change is
// written here; admins can read it but nothing in the app can edit or delete it.

import "server-only";
import { q } from "./db";

export type AuditEntry = {
  adminId?: number | null;
  actor: string;
  action: AuditAction;
  target?: string | null;
  detail?: Record<string, unknown> | null;
  ip?: string | null;
};

export type AuditAction =
  | "setup.failed"
  | "admin.created"
  | "admin.invited"
  | "admin.invite_revoked"
  | "admin.disabled"
  | "admin.enabled"
  | "admin.mfa_reset"
  | "login.success"
  | "login.failed"
  | "login.locked"
  | "login.blocked"
  | "mfa.failed"
  | "mfa.enrolled"
  | "mfa.recovery_used"
  | "mfa.recovery_regenerated"
  | "logout"
  | "session.revoked"
  | "password.changed"
  | "order.viewed"
  | "order.status"
  | "message.handled"
  | "message.reopened";

export async function audit(e: AuditEntry) {
  try {
    await q("insert into audit_log (admin_id, actor, action, target, detail, ip) values ($1, $2, $3, $4, $5, $6)", [
      e.adminId ?? null,
      e.actor.slice(0, 160),
      e.action,
      e.target ?? null,
      e.detail ? JSON.stringify(e.detail) : null,
      e.ip ?? null,
    ]);
    // the log covers the last 400 days
    if (Math.random() < 0.005) await q("delete from audit_log where at < now() - interval '400 days'");
  } catch (err) {
    // never let logging break the action itself, but make it visible in the server logs
    console.error("[audit] could not write", e.action, err);
  }
}
