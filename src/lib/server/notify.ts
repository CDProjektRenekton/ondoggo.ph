// Security emails to admins (account locked, password changed, invitations).
// Sent only when SMTP is configured; failures are logged, never shown to visitors.

import "server-only";
import { letter, mailConfigured, mailFrom, transport } from "@/lib/mail";

export async function notifyAdmin(to: string, subject: string, html: string, text: string) {
  if (!mailConfigured()) return false;
  try {
    await transport().sendMail({ from: mailFrom(), to, subject, html: letter(subject, html), text });
    return true;
  } catch (e) {
    console.error("[admin] could not send security email", subject, e);
    return false;
  }
}
