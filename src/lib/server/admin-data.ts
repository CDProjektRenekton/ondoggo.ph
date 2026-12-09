// Read-only queries behind the admin pages. Every function checks for a full,
// 2FA-verified admin session itself (cached per request), so no page can show
// this data by forgetting a check. Customer contact details only appear on a
// single order's page, and each of those views is written to the activity log.

import "server-only";
import { manilaDay as day, one, q } from "./db";
import { requireAdmin } from "./auth";
import { SOLD, type OrderStatus } from "@/lib/admin-types";

const sold = `status in (${SOLD.map((s) => `'${s}'`).join(", ")})`;
const today = day("now()");

/** "Juan Dela Cruz" → "Juan D." for lists and the activity feed. */
export function shortName(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

const n = (v: unknown) => Number(v ?? 0);
const iso = (v: unknown) => new Date(v as string).toISOString();

// ── overview ──

export async function overview() {
  await requireAdmin();
  const [sales, counts, visits, series, recent, feed] = await Promise.all([
    one(
      `select
         coalesce(sum(total) filter (where ${day("paid_at")} = ${today}), 0)::int as today,
         count(*) filter (where ${day("paid_at")} = ${today})::int as today_n,
         coalesce(sum(total) filter (where ${day("paid_at")} > ${today} - 7), 0)::int as week,
         count(*) filter (where ${day("paid_at")} > ${today} - 7)::int as week_n,
         coalesce(sum(total) filter (where ${day("paid_at")} > ${today} - 30), 0)::int as month,
         count(*) filter (where ${day("paid_at")} > ${today} - 30)::int as month_n,
         coalesce(sum(total) filter (where ${day("paid_at")} <= ${today} - 30 and ${day("paid_at")} > ${today} - 60), 0)::int as prev_month,
         coalesce(sum(items) filter (where ${day("paid_at")} > ${today} - 30), 0)::int as month_items
       from orders where ${sold} and paid_at is not null`,
    ),
    one(
      `select
         count(*) filter (where status = 'pending')::int as pending,
         count(*) filter (where status = 'pending' and created_at < now() - interval '24 hours')::int as pending_old,
         count(*) filter (where status = 'paid')::int as to_ship,
         (select count(*)::int from contact_messages where handled_at is null) as messages
       from orders`,
    ),
    one(
      `select
         count(distinct visitor) filter (where ${day("at")} = ${today})::int as today,
         (select coalesce(sum(v), 0)::int from (select count(distinct visitor) as v from page_views where ${day("at")} > ${today} - 7 group by ${day("at")}) d) as week,
         (select coalesce(sum(v), 0)::int from (select count(distinct visitor) as v from page_views where ${day("at")} > ${today} - 30 group by ${day("at")}) d) as month,
         count(*) filter (where ${day("at")} > ${today} - 7)::int as week_views
       from page_views where at > now() - interval '31 days'`,
    ),
    dailySeries(30),
    q(
      `select id, created_at, status, customer_name, items, total from orders order by created_at desc limit 6`,
    ),
    activity({ filter: "all", page: 1, size: 8 }),
  ]);
  return {
    sales: {
      today: n(sales?.today),
      todayOrders: n(sales?.today_n),
      week: n(sales?.week),
      weekOrders: n(sales?.week_n),
      month: n(sales?.month),
      monthOrders: n(sales?.month_n),
      monthItems: n(sales?.month_items),
      prevMonth: n(sales?.prev_month),
    },
    pending: n(counts?.pending),
    pendingOld: n(counts?.pending_old),
    toShip: n(counts?.to_ship),
    messages: n(counts?.messages),
    visitors: { today: n(visits?.today), week: n(visits?.week), month: n(visits?.month), weekViews: n(visits?.week_views) },
    series,
    recent: recent.map((r) => ({
      id: String(r.id),
      createdAt: iso(r.created_at),
      status: r.status as OrderStatus,
      customer: shortName(String(r.customer_name)),
      items: n(r.items),
      total: n(r.total),
    })),
    feed: feed.rows,
  };
}

export type DailyPoint = { day: string; sales: number; orders: number; views: number; visitors: number };

/** One row per Manila day for the last `days` days, zeros included. */
export async function dailySeries(days: number): Promise<DailyPoint[]> {
  await requireAdmin();
  const rows = await q(
    `with days as (
       select (${today} - g)::date as d from generate_series(0, $1::int - 1) as g
     ),
     s as (
       select ${day("paid_at")} as d, sum(total)::int as sales, count(*)::int as orders
         from orders where ${sold} and paid_at > now() - ($1::int + 1) * interval '1 day' group by 1
     ),
     v as (
       select ${day("at")} as d, count(*)::int as views, count(distinct visitor)::int as visitors
         from page_views where at > now() - ($1::int + 1) * interval '1 day' group by 1
     )
     select to_char(days.d, 'YYYY-MM-DD') as day, coalesce(s.sales, 0) as sales, coalesce(s.orders, 0) as orders,
            coalesce(v.views, 0) as views, coalesce(v.visitors, 0) as visitors
       from days left join s on s.d = days.d left join v on v.d = days.d
      order by days.d`,
    [days],
  );
  return rows.map((r) => ({ day: String(r.day), sales: n(r.sales), orders: n(r.orders), views: n(r.views), visitors: n(r.visitors) }));
}

// ── orders ──

export type OrderRow = {
  id: string;
  createdAt: string;
  status: OrderStatus;
  customer: string;
  city: string | null;
  items: number;
  total: number;
  payment: string;
  proof: boolean;
};

export async function listOrders(opts: { status?: OrderStatus | null; search?: string; page: number }) {
  await requireAdmin();
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.status) {
    params.push(opts.status);
    where.push(`status = $${params.length}`);
  }
  if (opts.search) {
    params.push(`%${opts.search.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
    where.push(`(id ilike $${params.length} or customer_name ilike $${params.length} or customer_email ilike $${params.length})`);
  }
  const w = where.length ? `where ${where.join(" and ")}` : "";
  const size = 25;
  const [rows, total] = await Promise.all([
    q(
      `select id, created_at, status, customer_name, address->>'city' as city, items, total, payment_method, proof_uploaded
         from orders ${w} order by created_at desc limit ${size} offset ${(opts.page - 1) * size}`,
      params,
    ),
    one<{ n: number }>(`select count(*)::int as n from orders ${w}`, params),
  ]);
  return {
    size,
    total: n(total?.n),
    rows: rows.map(
      (r): OrderRow => ({
        id: String(r.id),
        createdAt: iso(r.created_at),
        status: r.status as OrderStatus,
        customer: shortName(String(r.customer_name)),
        city: (r.city as string) || null,
        items: n(r.items),
        total: n(r.total),
        payment: String(r.payment_method),
        proof: Boolean(r.proof_uploaded),
      }),
    ),
  };
}

export async function statusCounts() {
  await requireAdmin();
  const rows = await q<{ status: OrderStatus; n: number }>("select status, count(*)::int as n from orders group by status");
  return Object.fromEntries(rows.map((r) => [r.status, n(r.n)])) as Partial<Record<OrderStatus, number>>;
}

export async function getOrder(id: string) {
  await requireAdmin();
  const [o, events] = await Promise.all([
    one("select * from orders where id = $1", [id]),
    q(
      `select e.at, e.actor, e.from_status, e.to_status, e.note, a.name as admin_name
         from order_events e left join admins a on a.id = e.admin_id
        where e.order_id = $1 order by e.at, e.id`,
      [id],
    ),
  ]);
  if (!o) return null;
  return {
    id: String(o.id),
    createdAt: iso(o.created_at),
    updatedAt: iso(o.updated_at),
    paidAt: o.paid_at ? iso(o.paid_at) : null,
    status: o.status as OrderStatus,
    name: String(o.customer_name),
    email: String(o.customer_email),
    phone: String(o.customer_phone),
    shippingLabel: String(o.shipping_label),
    shippingFee: n(o.shipping_fee),
    address: (o.address as Record<string, string | null> | null) ?? null,
    payment: String(o.payment_method),
    reference: (o.payment_reference as string) || null,
    proof: Boolean(o.proof_uploaded),
    lines: o.lines as { flavor: string; qty: number; price: number }[],
    items: n(o.items),
    subtotal: n(o.subtotal),
    total: n(o.total),
    notes: (o.notes as string) || null,
    emailed: Boolean(o.emailed),
    events: events.map((e) => ({
      at: iso(e.at),
      by: e.admin_name ? String(e.admin_name) : e.actor === "customer" ? "Customer" : String(e.actor),
      from: (e.from_status as OrderStatus) || null,
      to: e.to_status as OrderStatus,
      note: (e.note as string) || null,
    })),
  };
}

// ── traffic ──

export async function traffic(days: number) {
  await requireAdmin();
  const since = `${day("at")} > ${today} - $1::int`;
  const [series, pages, referrers, devices, countries, totals] = await Promise.all([
    dailySeries(days),
    q(`select path as label, count(*)::int as views, count(distinct visitor)::int as visitors from page_views where ${since} group by path order by views desc limit 10`, [days]),
    q(
      `select coalesce(referrer, 'Direct / none') as label, count(distinct (visitor, ${day("at")}))::int as visitors
         from page_views where ${since} group by 1 order by visitors desc limit 10`,
      [days],
    ),
    q(`select coalesce(device, 'unknown') as label, count(distinct (visitor, ${day("at")}))::int as visitors from page_views where ${since} group by 1 order by visitors desc`, [days]),
    q(
      `select coalesce(country, '—') as label, count(distinct (visitor, ${day("at")}))::int as visitors
         from page_views where ${since} group by 1 order by visitors desc limit 10`,
      [days],
    ),
    one(
      `select count(*)::int as views,
              (select coalesce(sum(v), 0)::int from (select count(distinct visitor) as v from page_views where ${since} group by ${day("at")}) d) as visitors,
              (select count(*)::int from orders where ${day("created_at")} > ${today} - $1::int) as orders
         from page_views where ${since}`,
      [days],
    ),
  ]);
  const list = (rows: Record<string, unknown>[], key: string) => rows.map((r) => ({ label: String(r.label), value: n(r[key]) }));
  return {
    series,
    views: n(totals?.views),
    visitors: n(totals?.visitors),
    orders: n(totals?.orders),
    pages: pages.map((r) => ({ label: String(r.label), value: n(r.views), visitors: n(r.visitors) })),
    referrers: list(referrers, "visitors"),
    devices: list(devices, "visitors"),
    countries: list(countries, "visitors"),
  };
}

// ── activity: admin actions and sign-ins, plus new orders and messages ──

export type ActivityFilter = "all" | "security" | "orders" | "messages";
export type ActivityItem = {
  at: string;
  kind: "audit" | "order" | "message";
  actor: string;
  action: string;
  target: string | null;
  detail: Record<string, unknown> | null;
  ip: string | null;
};

const FILTERS: Record<ActivityFilter, string> = {
  all: "true",
  security: "(action like 'login.%' or action like 'mfa.%' or action like 'setup.%' or action like 'admin.%' or action like 'password.%' or action like 'session.%' or action = 'logout')",
  orders: "(action like 'order.%')",
  messages: "(action like 'message.%')",
};

export async function activity(opts: { filter: ActivityFilter; page: number; size?: number }) {
  await requireAdmin();
  const size = opts.size ?? 40;
  const rows = await q(
    `select * from (
       select 'audit' as kind, at, actor, action, target, detail, ip from audit_log
       union all
       select 'order', created_at, customer_name, 'order.placed', id, jsonb_build_object('total', total, 'items', items), null from orders
       union all
       select 'message', created_at, name, 'message.received', id::text, null, null from contact_messages
     ) f
     where ${FILTERS[opts.filter]}
     order by at desc limit ${size + 1} offset ${(opts.page - 1) * size}`,
  );
  return {
    more: rows.length > size,
    rows: rows.slice(0, size).map(
      (r): ActivityItem => ({
        at: iso(r.at),
        kind: r.kind as ActivityItem["kind"],
        actor: r.kind === "audit" ? String(r.actor) : shortName(String(r.actor)),
        action: String(r.action),
        target: (r.target as string) ?? null,
        detail: (r.detail as Record<string, unknown>) ?? null,
        ip: (r.ip as string) ?? null,
      }),
    ),
  };
}

// ── messages ──

export async function listMessages(opts: { open: boolean; page: number }) {
  await requireAdmin();
  const size = 20;
  const rows = await q(
    `select m.id, m.created_at, m.name, m.email, m.message, m.emailed, m.handled_at, a.name as handled_by
       from contact_messages m left join admins a on a.id = m.handled_by
      where ${opts.open ? "m.handled_at is null" : "m.handled_at is not null"}
      order by m.created_at desc limit ${size + 1} offset ${(opts.page - 1) * size}`,
  );
  return {
    more: rows.length > size,
    rows: rows.slice(0, size).map((r) => ({
      id: String(r.id),
      createdAt: iso(r.created_at),
      name: String(r.name),
      email: String(r.email),
      message: String(r.message),
      emailed: Boolean(r.emailed),
      handledAt: r.handled_at ? iso(r.handled_at) : null,
      handledBy: (r.handled_by as string) ?? null,
    })),
  };
}

// ── team and sessions ──

export async function team() {
  const me = await requireAdmin();
  const [admins, invites, sessions] = await Promise.all([
    q(
      `select id, name, email, totp_enabled, disabled_at, last_login_at, created_at, locked_until > now() as locked,
              jsonb_array_length(recovery_codes) as codes_left
         from admins order by disabled_at nulls first, created_at`,
    ),
    q(`select id, email, name, created_at, expires_at from admin_invites where used_at is null and expires_at > now() order by created_at desc`),
    q(
      `select id, created_at, last_seen_at, ip, user_agent from admin_sessions
        where admin_id = $1 and stage = 'full' and expires_at > now() and last_seen_at > now() - interval '30 minutes'
        order by last_seen_at desc`,
      [me.admin.id],
    ),
  ]);
  return {
    me: me.admin,
    currentSession: me.id,
    admins: admins.map((a) => ({
      id: n(a.id),
      name: String(a.name),
      email: String(a.email),
      mfa: Boolean(a.totp_enabled),
      disabled: Boolean(a.disabled_at),
      locked: Boolean(a.locked),
      lastLogin: a.last_login_at ? iso(a.last_login_at) : null,
      createdAt: iso(a.created_at),
      codesLeft: n(a.codes_left),
    })),
    invites: invites.map((i) => ({ id: String(i.id), email: String(i.email), name: String(i.name), createdAt: iso(i.created_at), expiresAt: iso(i.expires_at) })),
    sessions: sessions.map((s) => ({ id: String(s.id), createdAt: iso(s.created_at), lastSeen: iso(s.last_seen_at), ip: (s.ip as string) ?? null, device: (s.user_agent as string) ?? null })),
  };
}
