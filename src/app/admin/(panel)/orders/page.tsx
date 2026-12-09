import type { Metadata } from "next";
import Link from "next/link";
import { PageHead, StatusPill, Tabs, Time } from "@/components/admin/bits";
import { listOrders, statusCounts } from "@/lib/server/admin-data";
import { ORDER_STATUSES, STATUS_LABEL, type OrderStatus } from "@/lib/admin-types";
import { formatPeso } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/site";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const sp = await searchParams;
  const status = ORDER_STATUSES.includes(sp.status as OrderStatus) ? (sp.status as OrderStatus) : null;
  const search = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));
  const [list, counts] = await Promise.all([listOrders({ status, search, page }), statusCounts()]);
  const all = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);

  const href = (p: { status?: string | null; page?: number }) => {
    const u = new URLSearchParams();
    const s = p.status === undefined ? status : p.status;
    if (s) u.set("status", s);
    if (search) u.set("q", search);
    if (p.page && p.page > 1) u.set("page", String(p.page));
    const qs = u.toString();
    return `/admin/orders${qs ? `?${qs}` : ""}`;
  };
  const pages = Math.max(1, Math.ceil(list.total / list.size));

  return (
    <>
      <PageHead title="Orders" sub="Check payment proof in the order email, then move each order along." />
      <div className="adm-filters">
        <Tabs
          label="Filter by status"
          items={[
            { href: href({ status: null }), label: "All", active: !status, count: all },
            ...ORDER_STATUSES.map((s) => ({ href: href({ status: s }), label: STATUS_LABEL[s], active: status === s, count: counts[s] ?? 0 })),
          ]}
        />
        <form className="adm-search" role="search" action="/admin/orders">
          {status && <input type="hidden" name="status" value={status} />}
          <input className="adm-input" type="search" name="q" defaultValue={search} placeholder="Order number, name or email" aria-label="Search orders" />
          <button className="adm-btn" type="submit">
            Search
          </button>
        </form>
      </div>

      <section className="adm-card">
        {list.rows.length ? (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Placed</th>
                  <th>Customer</th>
                  <th className="r">Items</th>
                  <th className="r">Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.rows.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/admin/orders/${o.id}`}>{o.id}</Link>
                    </td>
                    <td>
                      <Time iso={o.createdAt} />
                    </td>
                    <td>
                      {o.customer}
                      {o.city && <div className="adm-muted">{o.city}</div>}
                    </td>
                    <td className="r">{o.items}</td>
                    <td className="r">{formatPeso(o.total)}</td>
                    <td>
                      {PAYMENT_METHODS.find((p) => p.id === o.payment)?.label ?? o.payment}
                      <div className="adm-muted">{o.proof ? "Proof sent" : "No proof yet"}</div>
                    </td>
                    <td>
                      <StatusPill status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="adm-empty">{search || status ? "No orders match." : "No orders yet."}</p>
        )}
        {list.total > list.size && (
          <div className="adm-pager">
            <span>
              Page {page} of {pages} · {list.total} orders
            </span>
            <span className="adm-row-actions">
              {page > 1 && (
                <Link className="adm-btn adm-btn--small" href={href({ page: page - 1 })}>
                  Newer
                </Link>
              )}
              {page < pages && (
                <Link className="adm-btn adm-btn--small" href={href({ page: page + 1 })}>
                  Older
                </Link>
              )}
            </span>
          </div>
        )}
      </section>
    </>
  );
}
