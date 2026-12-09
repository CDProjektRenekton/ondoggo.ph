import type { Metadata } from "next";
import Link from "next/link";
import { PageHead, Tabs, Time } from "@/components/admin/bits";
import { ConfirmButton } from "@/components/admin/PanelForms";
import { listMessages } from "@/lib/server/admin-data";
import { setMessageHandled } from "../actions";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  const sp = await searchParams;
  const open = sp.view !== "done";
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));
  const list = await listMessages({ open, page });
  const base = open ? "/admin/messages" : "/admin/messages?view=done";
  const pageHref = (p: number) => `${base}${base.includes("?") ? "&" : "?"}page=${p}`;

  return (
    <>
      <PageHead title="Messages" sub="From the contact form on the About page. Reply by email, then mark them handled." />
      <div className="adm-filters">
        <Tabs
          label="Message status"
          items={[
            { href: "/admin/messages", label: "To reply", active: open },
            { href: "/admin/messages?view=done", label: "Handled", active: !open },
          ]}
        />
      </div>
      {list.rows.length ? (
        <div style={{ display: "grid", gap: 12 }}>
          {list.rows.map((m) => (
            <article key={m.id} className="adm-card">
              <div className="adm-card__head">
                <div>
                  <h2 style={{ fontSize: "1.05rem" }}>{m.name}</h2>
                  <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message to OnDogGo")}`}>{m.email}</a>
                </div>
                <p>
                  <Time iso={m.createdAt} />
                </p>
              </div>
              <p className="adm-message">{m.message}</p>
              <div className="adm-row-actions" style={{ marginTop: 12, alignItems: "center" }}>
                <a className="adm-btn adm-btn--small" href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message to OnDogGo")}`}>
                  Reply by email
                </a>
                {m.handledAt ? (
                  <>
                    <ConfirmButton action={setMessageHandled} fields={{ id: m.id, handled: "0" }}>
                      Move back to “To reply”
                    </ConfirmButton>
                    <span className="adm-muted">
                      Handled by {m.handledBy ?? "an admin"}, <Time iso={m.handledAt} relative />
                    </span>
                  </>
                ) : (
                  <ConfirmButton action={setMessageHandled} fields={{ id: m.id, handled: "1" }}>
                    Mark as handled
                  </ConfirmButton>
                )}
                {!m.emailed && <span className="adm-muted">Not emailed to the shop inbox</span>}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="adm-card">
          <p className="adm-empty">{open ? "All caught up. No messages waiting." : "No handled messages yet."}</p>
        </section>
      )}
      {(page > 1 || list.more) && (
        <div className="adm-pager">
          <span>Page {page}</span>
          <span className="adm-row-actions">
            {page > 1 && (
              <Link className="adm-btn adm-btn--small" href={pageHref(page - 1)}>
                Newer
              </Link>
            )}
            {list.more && (
              <Link className="adm-btn adm-btn--small" href={pageHref(page + 1)}>
                Older
              </Link>
            )}
          </span>
        </div>
      )}
    </>
  );
}
