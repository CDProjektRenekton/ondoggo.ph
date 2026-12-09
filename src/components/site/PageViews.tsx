"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Cookie-free page view counter. Sends the page path (never the query string)
 * and, on the first page only, where the visitor came from. Nothing is stored
 * in the browser. The server keeps no IP address; see /api/v.
 */
export function PageViews() {
  const pathname = usePathname();
  const last = useRef<{ path: string; at: number } | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (navigator.webdriver) return; // automated browsers
    const now = Date.now();
    // React may run effects twice in development; count a page once
    if (last.current && last.current.path === pathname && now - last.current.at < 1500) return;
    last.current = { path: pathname, at: now };
    const body = JSON.stringify({ p: pathname, r: first.current ? document.referrer : "" });
    first.current = false;
    const sent = navigator.sendBeacon?.("/api/v", new Blob([body], { type: "text/plain" }));
    if (!sent) fetch("/api/v", { method: "POST", body, keepalive: true }).catch(() => {});
  }, [pathname]);

  return null;
}
