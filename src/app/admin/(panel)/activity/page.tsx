import type { Metadata } from "next";
import Link from "next/link";
import { ActivityFeed, PageHead, Tabs } from "@/components/admin/bits";
import { activity, type ActivityFilter } from "@/lib/server/admin-data";

export const metadata: Metadata = { title: "Activity" };

const FILTERS: { id: ActivityFilter; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "security", label: "Sign-ins & security" },
  { id: "orders", label: "Orders" },
  { id: "messages", label: "Messages" },
];

export default async function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  const sp = await searchParams;
  const filter = FILTERS.find((f) => f.id === sp.filter)?.id ?? "all";
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));
  const list = await activity({ filter, page });
  const href = (f: ActivityFilter, p = 1) => `/admin/activity?filter=${f}${p > 1 ? `&page=${p}` : ""}`;

  return (
    <>
      <PageHead title="Activity" sub="Everything that happened on the site and in the admin, newest first." />
      <div className="adm-filters">
        <Tabs label="Filter activity" items={FILTERS.map((f) => ({ href: href(f.id), label: f.label, active: f.id === filter }))} />
      </div>
      <section className="adm-card">
        <ActivityFeed items={list.rows} empty="Nothing here yet." />
        {(page > 1 || list.more) && (
          <div className="adm-pager">
            <span>Page {page}</span>
            <span className="adm-row-actions">
              {page > 1 && (
                <Link className="adm-btn adm-btn--small" href={href(filter, page - 1)}>
                  Newer
                </Link>
              )}
              {list.more && (
                <Link className="adm-btn adm-btn--small" href={href(filter, page + 1)}>
                  Older
                </Link>
              )}
            </span>
          </div>
        )}
      </section>
      <p className="adm-muted" style={{ marginTop: 12 }}>
        The log can&apos;t be edited or deleted from the admin. Entries are kept for 400 days. Networks are shown shortened (e.g. 203.0.113.x) and visitors&apos; IP
        addresses are never stored.
      </p>
    </>
  );
}
