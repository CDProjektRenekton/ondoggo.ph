import type { Metadata } from "next";
import Link from "next/link";
import { ActivityFeed, Kpi, PageHead, StatusPill, Time } from "@/components/admin/bits";
import { DailyColumns, DailyLines } from "@/components/admin/Charts";
import { overview } from "@/lib/server/admin-data";
import { requireAdmin } from "@/lib/server/auth";
import { formatPeso } from "@/lib/format";

export const metadata: Metadata = { title: "Overview" };

function greeting() {
  const h = Number(new Date().toLocaleString("en-US", { timeZone: "Asia/Manila", hour: "numeric", hour12: false }));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function delta(now: number, before: number) {
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  return (
    <span className={pct >= 0 ? "adm-delta--up" : "adm-delta--down"}>
      {pct >= 0 ? "▲" : "▼"} {Math.abs(pct)}% vs previous 30 days
    </span>
  );
}

export default async function OverviewPage() {
  const { admin } = await requireAdmin();
  const d = await overview();
  const days = d.series.map((p) => p.day);
  const conversion = d.visitors.month ? (d.sales.monthOrders / d.visitors.month) * 100 : 0;

  return (
    <>
      <PageHead
        title={`${greeting()}, ${admin.name.split(" ")[0]}`}
        sub={new Date().toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "long", month: "long", day: "numeric" })}
      />

      {(d.pendingOld > 0 || d.messages > 0) && (
        <div className="adm-form" style={{ marginBottom: 18 }}>
          {d.pendingOld > 0 && (
            <p className="adm-alert adm-alert--info">
              <b>{d.pendingOld}</b> order{d.pendingOld === 1 ? " has" : "s have"} been waiting for payment for over a day.{" "}
              <Link href="/admin/orders?status=pending">Check payments</Link>
            </p>
          )}
          {d.messages > 0 && (
            <p className="adm-alert adm-alert--info">
              <b>{d.messages}</b> message{d.messages === 1 ? "" : "s"} waiting for a reply. <Link href="/admin/messages">Read messages</Link>
            </p>
          )}
        </div>
      )}

      <section className="adm-kpis" aria-label="Key numbers">
        <Kpi label="Sales today" value={formatPeso(d.sales.today)} sub={`${d.sales.todayOrders} paid order${d.sales.todayOrders === 1 ? "" : "s"}`} />
        <Kpi label="Sales, last 7 days" value={formatPeso(d.sales.week)} sub={`${d.sales.weekOrders} paid order${d.sales.weekOrders === 1 ? "" : "s"}`} />
        <Kpi label="Sales, last 30 days" value={formatPeso(d.sales.month)} sub={delta(d.sales.month, d.sales.prevMonth) ?? `${d.sales.monthItems} leashes sold`} />
        <Kpi label="Awaiting payment" value={d.pending} sub="Check GCash / BDO, then mark paid" href="/admin/orders?status=pending" alert={d.pendingOld > 0} />
        <Kpi label="Ready to ship" value={d.toShip} sub="Paid, not shipped yet" href="/admin/orders?status=paid" />
        <Kpi label="Visitors, last 7 days" value={d.visitors.week.toLocaleString("en-PH")} sub={`${d.visitors.weekViews.toLocaleString("en-PH")} page views`} href="/admin/traffic?days=7" />
        <Kpi label="Conversion, 30 days" value={`${conversion.toFixed(1)}%`} sub="Paid orders per visitor" />
      </section>

      <div className="adm-grid adm-section">
        <section className="adm-card">
          <div className="adm-card__head">
            <h2>Sales per day</h2>
            <p>Paid orders, last 30 days</p>
          </div>
          <DailyColumns
            title="Sales per day"
            days={days}
            values={d.series.map((p) => p.sales)}
            unit="peso"
            color="var(--adm-series-maroon)"
            extra={{ name: "paid orders", values: d.series.map((p) => p.orders) }}
          />
        </section>
        <section className="adm-card">
          <div className="adm-card__head">
            <h2>Visitors per day</h2>
            <p>Last 30 days · <Link href="/admin/traffic">Traffic details</Link></p>
          </div>
          <DailyLines title="Visitors per day" days={days} series={[{ name: "Visitors", color: "var(--adm-series-blue)", values: d.series.map((p) => p.visitors) }]} />
        </section>
      </div>

      <div className="adm-grid adm-section">
        <section className="adm-card">
          <div className="adm-card__head">
            <h2>Latest orders</h2>
            <Link href="/admin/orders">All orders</Link>
          </div>
          {d.recent.length ? (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th className="r">Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {d.recent.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/admin/orders/${o.id}`}>{o.id}</Link>
                        <div className="adm-muted">
                          <Time iso={o.createdAt} relative />
                        </div>
                      </td>
                      <td>{o.customer}</td>
                      <td className="r">{formatPeso(o.total)}</td>
                      <td>
                        <StatusPill status={o.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="adm-empty">No orders yet. They&apos;ll show up here as soon as someone checks out.</p>
          )}
        </section>
        <section className="adm-card">
          <div className="adm-card__head">
            <h2>Recent activity</h2>
            <Link href="/admin/activity">Full log</Link>
          </div>
          <ActivityFeed items={d.feed} />
        </section>
      </div>
    </>
  );
}
