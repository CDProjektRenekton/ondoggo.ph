// Small helpers for reading who/what is making a request. Server-only.

import "server-only";

/** Client IP as Vercel reports it. Vercel overwrites these headers, so they can't be spoofed there. */
export function clientIp(h: Headers) {
  return h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

/**
 * Shortened IP for the admin activity log: enough to notice "a sign-in from a
 * new network", not enough to identify a person (203.0.113.x, 2001:db8:85a3::/48).
 */
export function maskIp(ip: string) {
  if (ip === "local" || ip === "::1" || ip === "127.0.0.1") return "local";
  const v4 = ip.replace(/^::ffff:/, "");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(v4)) return v4.split(".").slice(0, 3).join(".") + ".x";
  const groups = ip.split(":").filter(Boolean).slice(0, 3);
  return groups.length ? `${groups.join(":")}::/48` : "unknown";
}

export function deviceOf(ua: string) {
  if (/ipad|tablet|kindle|playbook|silk|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return "mobile";
  return "desktop";
}

/** "Chrome on Windows" style label for the sessions list. */
export function browserOf(ua: string) {
  const browser = /edg\//i.test(ua)
    ? "Edge"
    : /opr\//i.test(ua)
      ? "Opera"
      : /firefox|fxios/i.test(ua)
        ? "Firefox"
        : /chrome|crios/i.test(ua)
          ? "Chrome"
          : /safari/i.test(ua)
            ? "Safari"
            : "Browser";
  const os = /windows/i.test(ua)
    ? "Windows"
    : /iphone|ipad|ipod/i.test(ua)
      ? "iOS"
      : /mac os/i.test(ua)
        ? "macOS"
        : /android/i.test(ua)
          ? "Android"
          : /linux/i.test(ua)
            ? "Linux"
            : "unknown OS";
  return `${browser} on ${os}`;
}

export const isBot = (ua: string) =>
  !ua || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|curl|wget|python|axios|node-fetch|go-http|java\//i.test(ua);
