// Small presentational pieces shared by admin pages (server components).

import Link from "next/link";
import type { ReactNode } from "react";
import { formatPeso } from "@/lib/format";
import { STATUS_LABEL, type OrderStatus } from "@/lib/admin-types";
import type { ActivityItem } from "@/lib/server/admin-data";

const TZ = "Asia/Manila";

export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-PH", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export const whenLong = (iso: string) =>
  new Date(iso).toLocaleString("en-PH", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export function ago(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d < 14 ? `${d} d ago` : when(iso);
}

export function Time({ iso, relative }: { iso: string; relative?: boolean }) {
  return (
    <time dateTime={iso} title={whenLong(iso)}>
      {relative ? ago(iso) : when(iso)}
    </time>
  );
}

export function StatusPill({ status }: { status: OrderStatus }) {
  return <span className={`adm-pill adm-pill--${status}`}>{STATUS_LABEL[status]}</span>;
}

export function Kpi({ label, value, sub, href, alert }: { label: string; value: ReactNode; sub?: ReactNode; href?: string; alert?: boolean }) {
  const body = (
    <>
      <span className="adm-kpi__label">{label}</span>
      <span className="adm-kpi__value">{value}</span>
      {sub && <span className="adm-kpi__sub">{sub}</span>}
    </>
  );
  const cls = `adm-kpi${alert ? " adm-kpi--alert" : ""}`;
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="adm-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </header>
  );
}

export function Tabs({ items, label }: { items: { href: string; label: string; active: boolean; count?: number }[]; label: string }) {
  return (
    <nav className="adm-tabs" aria-label={label}>
      {items.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.active ? "true" : undefined} scroll={false}>
          {t.label}
          {t.count !== undefined && <span className="num"> {t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

// ── activity feed ──

type Tone = "good" | "warn" | "bad" | "plain";
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

function describe(a: ActivityItem): { icon: string; tone: Tone; text: ReactNode; meta?: string } {
  const d = a.detail ?? {};
  const orderLink = a.target ? <Link href={`/admin/orders/${a.target}`}>{a.target}</Link> : null;
  switch (a.action) {
    case "order.placed":
      return { icon: "₱", tone: "plain", text: <>New order {orderLink} from {a.actor}</>, meta: `${formatPeso(Number(d.total ?? 0))} · ${str(d.items)} item(s)` };
    case "message.received":
      return { icon: "✉", tone: "plain", text: <>New message from {a.actor}</> };
    case "order.status":
      return {
        icon: "↻",
        tone: "plain",
        text: (
          <>
            <b>{a.actor}</b> marked {orderLink} as {STATUS_LABEL[d.to as OrderStatus]?.toLowerCase() ?? str(d.to)}
          </>
        ),
        meta: d.note ? `Note: ${str(d.note)}` : undefined,
      };
    case "order.viewed":
      return { icon: "◉", tone: "plain", text: <><b>{a.actor}</b> opened order {orderLink}</>, meta: "Customer details viewed" };
    case "message.handled":
      return { icon: "✓", tone: "good", text: <><b>{a.actor}</b> marked a message as handled</> };
    case "message.reopened":
      return { icon: "↺", tone: "plain", text: <><b>{a.actor}</b> reopened a message</> };
    case "login.success":
      return { icon: "✓", tone: "good", text: <><b>{a.actor}</b> signed in</>, meta: [str(d.method), str(d.browser)].filter(Boolean).join(" · ") };
    case "logout":
      return { icon: "→", tone: "plain", text: <><b>{a.actor}</b> signed out</> };
    case "login.failed":
      return { icon: "!", tone: "warn", text: <>Failed sign-in as <b>{a.actor}</b></>, meta: str(d.reason) };
    case "mfa.failed":
      return { icon: "!", tone: "warn", text: <>Wrong 2-step code for <b>{a.actor}</b></>, meta: str(d.during || d.reason) };
    case "login.locked":
      return { icon: "×", tone: "bad", text: <>Account <b>{a.actor}</b> locked after too many attempts</> };
    case "login.blocked":
      return { icon: "×", tone: "bad", text: <>Sign-in blocked for <b>{a.actor}</b></>, meta: str(d.reason) };
    case "setup.failed":
      return { icon: "!", tone: "warn", text: <>Wrong setup key entered</> };
    case "mfa.enrolled":
      return { icon: "✓", tone: "good", text: <><b>{a.actor}</b> turned on 2-step sign-in</> };
    case "mfa.recovery_used":
      return { icon: "!", tone: "warn", text: <><b>{a.actor}</b> signed in with a recovery code</>, meta: `${str(d.remaining)} codes left` };
    case "mfa.recovery_regenerated":
      return { icon: "↻", tone: "plain", text: <><b>{a.actor}</b> made new recovery codes</> };
    case "password.changed":
      return { icon: "✓", tone: "good", text: <><b>{a.actor}</b> changed their password</> };
    case "session.revoked":
      return { icon: "→", tone: "plain", text: <><b>{a.actor}</b> signed out other devices</>, meta: `${str(d.count)} session(s)` };
    case "admin.created":
      return { icon: "+", tone: "good", text: <>Admin account created for <b>{a.target}</b></>, meta: str(d.via) };
    case "admin.invited":
      return { icon: "+", tone: "plain", text: <><b>{a.actor}</b> invited <b>{a.target}</b></> };
    case "admin.invite_revoked":
      return { icon: "×", tone: "plain", text: <><b>{a.actor}</b> cancelled the invite for <b>{a.target}</b></> };
    case "admin.disabled":
      return { icon: "×", tone: "bad", text: <><b>{a.actor}</b> disabled <b>{a.target}</b></> };
    case "admin.enabled":
      return { icon: "✓", tone: "good", text: <><b>{a.actor}</b> re-enabled <b>{a.target}</b></> };
    case "admin.mfa_reset":
      return { icon: "!", tone: "warn", text: <><b>{a.actor}</b> reset 2-step sign-in for <b>{a.target}</b></> };
    default:
      return { icon: "•", tone: "plain", text: <>{a.action}</> };
  }
}

export function ActivityFeed({ items, empty = "Nothing yet." }: { items: ActivityItem[]; empty?: string }) {
  if (!items.length) return <p className="adm-empty">{empty}</p>;
  return (
    <ul className="adm-feed">
      {items.map((a, i) => {
        const { icon, tone, text, meta } = describe(a);
        return (
          <li key={`${a.at}-${i}`}>
            <span className={`adm-feed__icon${tone === "plain" ? "" : ` adm-feed__icon--${tone}`}`} aria-hidden="true">
              {icon}
            </span>
            <div className="adm-feed__text">
              <div>{text}</div>
              {(meta || a.ip) && <div className="adm-feed__meta">{[meta, a.ip ? `network ${a.ip}` : ""].filter(Boolean).join(" · ")}</div>}
            </div>
            <Time iso={a.at} relative />
          </li>
        );
      })}
    </ul>
  );
}
