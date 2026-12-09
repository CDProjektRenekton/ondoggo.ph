// Database schema. Every statement is idempotent, so the whole list runs in
// one transaction whenever SCHEMA_VERSION goes up. Add new statements at the
// end (e.g. "alter table … add column if not exists …") and bump the version.

export const SCHEMA_VERSION = 1;

export const MIGRATIONS = [
  `create table if not exists odg_schema (version int not null)`,

  // ── admin accounts ──
  `create table if not exists admins (
    id serial primary key,
    email text not null unique,
    name text not null,
    password_hash text not null,
    totp_secret text,
    totp_enabled boolean not null default false,
    totp_last_step bigint not null default 0,
    recovery_codes jsonb not null default '[]',
    failed_attempts int not null default 0,
    locked_until timestamptz,
    disabled_at timestamptz,
    last_login_at timestamptz,
    password_changed_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    created_by int references admins(id) on delete set null
  )`,
  `create table if not exists admin_invites (
    id text primary key,
    email text not null,
    name text not null,
    created_by int references admins(id) on delete set null,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null,
    used_at timestamptz
  )`,
  `create table if not exists admin_sessions (
    id text primary key,
    admin_id int not null references admins(id) on delete cascade,
    stage text not null,
    created_at timestamptz not null default now(),
    last_seen_at timestamptz not null default now(),
    expires_at timestamptz not null,
    ip text,
    user_agent text
  )`,
  `create index if not exists admin_sessions_admin on admin_sessions (admin_id)`,

  // ── activity log: sign-ins, failed attempts and every admin change ──
  `create table if not exists audit_log (
    id bigserial primary key,
    at timestamptz not null default now(),
    admin_id int references admins(id) on delete set null,
    actor text not null,
    action text not null,
    target text,
    detail jsonb,
    ip text
  )`,
  `create index if not exists audit_log_at on audit_log (at desc)`,
  `create index if not exists audit_log_ip on audit_log (ip, at)`,

  // ── shop ──
  `create table if not exists orders (
    id text primary key,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    status text not null default 'pending',
    paid_at timestamptz,
    customer_name text not null,
    customer_email text not null,
    customer_phone text not null,
    shipping_method text not null,
    shipping_label text not null,
    shipping_fee int not null,
    address jsonb,
    payment_method text not null,
    payment_reference text,
    proof_uploaded boolean not null default false,
    lines jsonb not null,
    items int not null,
    subtotal int not null,
    total int not null,
    notes text,
    emailed boolean not null default false
  )`,
  `create index if not exists orders_created on orders (created_at desc)`,
  `create index if not exists orders_status on orders (status)`,
  `create table if not exists order_events (
    id bigserial primary key,
    order_id text not null references orders(id) on delete cascade,
    at timestamptz not null default now(),
    admin_id int references admins(id) on delete set null,
    actor text not null,
    from_status text,
    to_status text not null,
    note text
  )`,
  `create index if not exists order_events_order on order_events (order_id, at)`,
  `create table if not exists contact_messages (
    id bigserial primary key,
    created_at timestamptz not null default now(),
    name text not null,
    email text not null,
    message text not null,
    emailed boolean not null default false,
    handled_at timestamptz,
    handled_by int references admins(id) on delete set null
  )`,

  // ── traffic: no cookies, no IP addresses ──
  // visitor is a hash of (daily random salt + IP + browser); the salt is
  // deleted the next day, so visits cannot be linked across days or traced back.
  `create table if not exists page_views (
    id bigserial primary key,
    at timestamptz not null default now(),
    path text not null,
    visitor text not null,
    referrer text,
    device text,
    country text
  )`,
  `create index if not exists page_views_at on page_views (at)`,
  `create table if not exists visit_salts (day date primary key, salt text not null)`,
];
