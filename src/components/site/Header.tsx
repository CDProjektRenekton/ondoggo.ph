"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logotype } from "./Logo";
import { cartCount, useCart, usePacking } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

const NAV = [
  { href: "/leash", label: "Shop" },
  { href: "/about", label: "About Us" },
  { href: "/about#contact", label: "Contact" },
];

export function Header() {
  const pathname = usePathname();
  const lines = useCart((s) => s.lines);
  const landed = usePacking((s) => s.landed);
  const hydrated = useHydrated();
  const count = hydrated ? cartCount(lines) : 0;
  const [open, setOpen] = useState(false);
  const badge = useRef<HTMLSpanElement>(null);

  // bump the badge when a packed box lands
  useEffect(() => {
    if (!landed || !badge.current) return;
    badge.current.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.45)" }, { transform: "scale(1)" }],
      { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
  }, [landed]);

  return (
    <header className="site-header">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div className="site-header__bar">
        <Link href="/" className="site-header__logo" aria-label="OnDogGo home" onClick={() => setOpen(false)}>
          <Logotype />
        </Link>
        <nav className={`site-nav ${open ? "is-open" : ""}`} aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={pathname === n.href ? "page" : undefined} onClick={() => setOpen(false)}>
              {n.label}
            </Link>
          ))}
        </nav>
        <Link href="/cart" className="site-header__cart" onClick={() => setOpen(false)} data-cart-target aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3.5 9.5h17l-1.6 10.1a1.6 1.6 0 0 1-1.6 1.4H6.7a1.6 1.6 0 0 1-1.6-1.4L3.5 9.5Z" />
            <path d="M8.5 9.5V7a3.5 3.5 0 0 1 7 0v2.5" />
          </svg>
          <span ref={badge} className="site-header__count" data-empty={count === 0 || undefined}>
            {count}
          </span>
        </Link>
        <button
          type="button"
          className="site-header__menu"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          <span />
          <span />
        </button>
      </div>
    </header>
  );
}
