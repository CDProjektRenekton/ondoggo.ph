import type { Metadata } from "next";
import { Kpi, PageHead, Tabs } from "@/components/admin/bits";
import { DailyLines, RankedBars } from "@/components/admin/Charts";
import { traffic } from "@/lib/server/admin-data";

export const metadata: Metadata = { title: "Traffic" };

const RANGES = [7, 30, 90] as const;
const COUNTRY = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => {
  try {
    return code.length === 2 ? (COUNTRY.of(code) ?? code) : "Unknown";
  } catch {
    return code;
  }
};
const DEVICE: Record<string, string> = { mobile: "Phones", desktop: "Computers", tablet: "Tablets" };
const PAGE: Record<string, string> = { "/": "Home", "/leash": "Shop (the leash)", "/about": "About", "/cart": "Cart", "/checkout": "Checkout", "/checkout/thanks": "Order placed" };

export default async function TrafficPage({ searchParams }: PageProps<"/admin/traffic">) {
  const sp = await searchParams;
  const days = RANGES.find((r) => String(r) === sp.days) ?? 30;
  const t = await traffic(days);
  const rate = t.visitors ? (t.orders / t.visitors) * 100 : 0;

  return (
    <>
      <PageHead title="Traffic" sub="Counted on this site without cookies or stored IP addresses." />
      <div className="adm-filters">
        <Tabs label="Date range" items={RANGES.map((r) => ({ href: `/admin/traffic?days=${r}`, label: `Last ${r} days`, active: r === days }))} />
      </div>

      <section className="adm-kpis" aria-label="Totals">
        <Kpi label="Visitors" value={t.visitors.toLocaleString("en-PH")} sub="Each person counted once per day" />
        <Kpi label="Page views" value={t.views.toLocaleString("en-PH")} sub={t.visitors ? `${(t.views / t.visitors).toFixed(1)} pages per visitor` : "—"} />
        <Kpi label="Orders placed" value={t.orders.toLocaleString("en-PH")} sub="Any status" />
        <Kpi label="Order rate" value={`${rate.toFixed(1)}%`} sub="Orders per visitor" />
      </section>

      <section className="adm-card adm-section">
        <div className="adm-card__head">
          <h2>Visitors and page views</h2>
          <p>Per day, Manila time</p>
        </div>
        <DailyLines
          title="Visitors and page views per day"
          days={t.series.map((p) => p.day)}
          series={[
            { name: "Page views", color: "var(--adm-series-red)", values: t.series.map((p) => p.views) },
            { name: "Visitors", color: "var(--adm-series-blue)", values: t.series.map((p) => p.visitors) },
          ]}
        />
      </section>

      <div className="adm-grid adm-section">
        <section className="adm-card">
          <div className="adm-card__head">
            <h2>Top pages</h2>
            <p>Page views</p>
          </div>
          <RankedBars
            color="var(--adm-series-red)"
            rows={t.pages.map((p) => ({ label: PAGE[p.label] ? `${PAGE[p.label]} · ${p.label}` : p.label, value: p.value, note: `${p.visitors} visitors` }))}
            empty="No page views yet."
          />
        </section>
        <section className="adm-card">
          <div className="adm-card__head">
            <h2>Where visitors came from</h2>
            <p>Visitors</p>
          </div>
          <RankedBars color="var(--adm-series-blue)" rows={t.referrers} empty="No visitors yet." />
        </section>
        <section className="adm-card">
          <div className="adm-card__head">
            <h2>Devices</h2>
            <p>Visitors</p>
          </div>
          <RankedBars color="var(--adm-series-blue)" rows={t.devices.map((r) => ({ ...r, label: DEVICE[r.label] ?? r.label }))} empty="No visitors yet." />
        </section>
        <section className="adm-card">
          <div className="adm-card__head">
            <h2>Countries</h2>
            <p>Visitors</p>
          </div>
          <RankedBars color="var(--adm-series-blue)" rows={t.countries.map((r) => ({ ...r, label: countryName(r.label) }))} empty="No visitors yet." />
        </section>
      </div>

      <section className="adm-card adm-section">
        <h2>How this is counted</h2>
        <ul className="adm-steps" style={{ marginBottom: 0 }}>
          <li>No cookies and nothing stored in visitors&apos; browsers, so no consent banner is needed.</li>
          <li>IP addresses are never saved. A visitor is recognised for one day by a scrambled code that can&apos;t be traced back to them.</li>
          <li>Only the page address is kept (never anything after the “?”), plus the referring website, device type and country.</li>
          <li>Search engine bots, link previews and admin pages are not counted. Data older than about 13 months is deleted.</li>
        </ul>
      </section>
    </>
  );
}
