"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/orders", label: "Orders", badge: "orders" },
  { href: "/admin/traffic", label: "Traffic" },
  { href: "/admin/messages", label: "Messages", badge: "messages" },
  { href: "/admin/activity", label: "Activity" },
  { href: "/admin/team", label: "Team & security" },
] as const;

export function AdminNav({ badges }: { badges: { orders: number; messages: number } }) {
  const pathname = usePathname();
  return (
    <nav className="adm-nav" aria-label="Admin">
      {LINKS.map((l) => {
        const active = l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href);
        const count = "badge" in l ? badges[l.badge] : 0;
        return (
          <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined}>
            {l.label}
            {count > 0 && (
              <span className="adm-nav__badge" aria-label={`${count} need attention`}>
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * The server ends a session after 30 idle minutes. This hides the dashboard on
 * screen at the same moment, so customer details aren't left showing on an
 * unattended computer.
 */
export function IdleGuard({ minutes }: { minutes: number }) {
  const pathname = usePathname();
  useEffect(() => {
    // a full page load on purpose: it also clears admin pages kept in the browser's memory
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    const t = window.setTimeout(() => window.location.assign("/admin/login?expired=1"), minutes * 60_000);
    return () => window.clearTimeout(t);
  }, [pathname, minutes]);
  return null;
}
