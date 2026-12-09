import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead, StatusPill, Time, whenLong } from "@/components/admin/bits";
import { StatusForm } from "@/components/admin/PanelForms";
import { getOrder } from "@/lib/server/admin-data";
import { audit } from "@/lib/server/audit";
import { requestMeta, requireAdmin } from "@/lib/server/auth";
import { one } from "@/lib/server/db";
import { NEXT_STATUS, STATUS_LABEL } from "@/lib/admin-types";
import { flavorById, PRODUCT } from "@/lib/catalog";
import { formatPeso } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/site";

export const metadata: Metadata = { title: "Order" };

export default async function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const s = await requireAdmin();
  const { id } = await params;
  if (!/^ODG-\d{6}-[0-9A-F]{6}$/.test(id)) notFound();
  const o = await getOrder(id);
  if (!o) notFound();

  // customer details are personal data: record who looked (once per 15 minutes per admin)
  const seen = await one(
    "select 1 from audit_log where admin_id = $1 and action = 'order.viewed' and target = $2 and at > now() - interval '15 minutes'",
    [s.admin.id, id],
  );
  if (!seen) {
    const { ip } = await requestMeta();
    await audit({ adminId: s.admin.id, actor: s.admin.email, action: "order.viewed", target: id, ip });
  }

  const a = o.address;
  const pay = PAYMENT_METHODS.find((p) => p.id === o.payment);

  return (
    <>
      <p style={{ margin: "0 0 8px" }}>
        <Link href="/admin/orders">← Orders</Link>
      </p>
      <PageHead title={o.id} sub={<>Placed {whenLong(o.createdAt)}</>}>
        <StatusPill status={o.status} />
      </PageHead>

      <div className="adm-grid">
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <section className="adm-card">
            <h2>Items</h2>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <tbody>
                  {o.lines.map((l) => (
                    <tr key={l.flavor}>
                      <td>
                        {PRODUCT.shortName}, {flavorById(l.flavor)?.name ?? l.flavor}
                        <div className="adm-muted">
                          {l.qty} × {formatPeso(l.price)}
                        </div>
                      </td>
                      <td className="r">{formatPeso(l.qty * l.price)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td>Shipping · {o.shippingLabel}</td>
                    <td className="r">{o.shippingFee ? formatPeso(o.shippingFee) : "Free"}</td>
                  </tr>
                  <tr>
                    <td>
                      <b>Total</b>
                    </td>
                    <td className="r">
                      <b>{formatPeso(o.total)}</b>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="adm-card">
            <h2>Customer</h2>
            <dl className="adm-dl">
              <dt>Name</dt>
              <dd>{o.name}</dd>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${o.email}?subject=${encodeURIComponent(`Your OnDogGo order ${o.id}`)}`}>{o.email}</a>
              </dd>
              <dt>Mobile</dt>
              <dd>
                <a href={`tel:${o.phone}`}>{o.phone}</a>
              </dd>
              <dt>Delivery</dt>
              <dd>
                {o.shippingLabel}
                {a ? (
                  <div>
                    {[a.street, a.barangay, a.city, a.province, a.zip].filter(Boolean).join(", ")}
                    {a.landmark && <div className="adm-muted">Landmark: {a.landmark}</div>}
                  </div>
                ) : (
                  <div className="adm-muted">Meet-up; arrange a time and place by email.</div>
                )}
              </dd>
              {o.notes && (
                <>
                  <dt>Notes</dt>
                  <dd className="adm-message">{o.notes}</dd>
                </>
              )}
            </dl>
          </section>

          <section className="adm-card">
            <h2>Payment</h2>
            <dl className="adm-dl">
              <dt>Method</dt>
              <dd>{pay?.label ?? o.payment}</dd>
              <dt>Reference</dt>
              <dd>{o.reference ?? <span className="adm-muted">None given</span>}</dd>
              <dt>Proof</dt>
              <dd>{o.proof ? "Screenshot attached to the order email" : <span className="adm-muted">Not uploaded; the customer was asked to reply with it</span>}</dd>
              <dt>Paid</dt>
              <dd>{o.paidAt ? whenLong(o.paidAt) : <span className="adm-muted">Not marked as paid</span>}</dd>
              <dt>Order email</dt>
              <dd>{o.emailed ? "Sent to the shop and the customer" : <span className="adm-muted">Not emailed (check the email settings)</span>}</dd>
            </dl>
          </section>
        </div>

        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <section className="adm-card">
            <h2>Status</h2>
            <StatusForm id={o.id} from={o.status} options={NEXT_STATUS[o.status]} />
          </section>
          <section className="adm-card">
            <h2>History</h2>
            <ol className="adm-timeline">
              {o.events.map((e, i) => (
                <li key={i}>
                  <div>
                    <b>{STATUS_LABEL[e.to]}</b> <span className="adm-muted">by {e.by}</span>
                  </div>
                  {e.note && <div className="adm-message">{e.note}</div>}
                  <div className="adm-muted">
                    <Time iso={e.at} />
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
