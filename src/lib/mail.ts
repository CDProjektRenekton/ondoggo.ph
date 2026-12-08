// Server-only email helpers. Imported by route handlers, never by components.
//
// Configure with environment variables (see .env.example):
//   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS   required to send anything
//   SMTP_SECURE        "true" for implicit TLS; defaults to true on port 465
//   MAIL_FROM          e.g. "ondoggo <ondoggoph@gmail.com>"; defaults to SMTP_USER
//   ORDER_NOTIFY_TO    where new orders and contact messages go; defaults to the shop email

import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { SITE } from "./site";

let cached: Transporter | null = null;

export function mailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export function transport() {
  if (cached) return cached;
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
  cached = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return cached;
}

export const mailFrom = () => process.env.MAIL_FROM || `ondoggo <${process.env.SMTP_USER}>`;
export const notifyTo = () => process.env.ORDER_NOTIFY_TO || SITE.email;

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** Wraps email body HTML in the ondoggo letterhead. Inline styles only: mail clients ignore stylesheets. */
export function letter(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#fbf4ea;font-family:Arial,Helvetica,sans-serif;color:#2a0a10">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf4ea;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#761c29;padding:22px 28px;color:#f6ead8;font-size:26px;font-weight:bold;letter-spacing:-0.5px">ondoggo</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.2;color:#761c29">${title}</h1>
${body}
</td></tr>
<tr><td style="padding:18px 28px;background:#f6ead8;font-size:12px;color:#6b4a50">${esc(SITE.legalName)} · ${esc(SITE.address)} · <a href="mailto:${SITE.email}" style="color:#761c29">${SITE.email}</a></td></tr>
</table></td></tr></table></body></html>`;
}
