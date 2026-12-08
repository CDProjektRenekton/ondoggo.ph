"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { PRODUCT, flavorById } from "@/lib/catalog";
import { formatPeso } from "@/lib/format";
import { PAYMENT_METHODS, SITE } from "@/lib/site";
import { RECEIPT_KEY, type OrderReceipt } from "@/lib/order";

const read = () => (typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(RECEIPT_KEY));

export function ThankYou() {
  const raw = useSyncExternalStore(
    () => () => {},
    read,
    () => null,
  );
  const r = useMemo<OrderReceipt | null>(() => {
    try {
      return raw ? (JSON.parse(raw) as OrderReceipt) : null;
    } catch {
      return null;
    }
  }, [raw]);

  if (!r) {
    return (
      <div className="thanks">
        <h1 className="h-page">thank woo, pawrent!</h1>
        <p className="thanks__lede">
          If you just placed an order, check your inbox for the confirmation. Questions? Email{" "}
          <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
        </p>
        <Link href="/" className="btn btn--primary">
          Back home
        </Link>
      </div>
    );
  }

  const method = PAYMENT_METHODS.find((p) => p.id === r.payment)!;
  return (
    <div className="thanks">
      <p className="thanks__id">Order {r.orderId}</p>
      <h1 className="h-page">thank woo, {r.name.split(" ")[0].toLowerCase()}!</h1>
      <p className="thanks__lede">
        Your leash is packed in the red box and waiting for your payment to clear.
        {r.emailed ? ` We sent the details to ${r.email}.` : ""}
      </p>

      <div className="thanks__grid">
        <section className="thanks__card" aria-labelledby="next-title">
          <h2 id="next-title">What happens next</h2>
          <ol className="steps">
            {r.proofSent ? (
              <li>
                <span>We check your {method.label} payment against your screenshot.</span>
              </li>
            ) : (
              <li>
                <span>
                  Send exactly <strong>{formatPeso(r.total)}</strong> by {method.label}, then reply to our email with the receipt
                  screenshot.
                </span>
              </li>
            )}
            <li>We email you when your order is confirmed.</li>
            <li>{r.shippingLabel.startsWith("Meet-up") ? "We email you to set a meet-up time and place." : "We hand your box to the courier and send you the tracking details."}</li>
          </ol>
          {!r.proofSent && (
            <div className="thanks__qr">
              <Image src={method.qr} alt={`OnDogGo ${method.label} QR code`} width={900} height={1268} sizes="220px" />
            </div>
          )}
        </section>

        <section className="thanks__card" aria-labelledby="sum-title">
          <h2 id="sum-title">Your order</h2>
          <dl className="summary__rows">
            {r.lines.map((l) => (
              <div key={l.flavor}>
                <dt>
                  {flavorById(l.flavor)?.name} × {l.qty}
                </dt>
                <dd>{formatPeso(l.qty * PRODUCT.price)}</dd>
              </div>
            ))}
            <div>
              <dt>{r.shippingLabel}</dt>
              <dd>{r.shipping ? formatPeso(r.shipping) : "Free"}</dd>
            </div>
            <div className="summary__total">
              <dt>Total</dt>
              <dd>{formatPeso(r.total)}</dd>
            </div>
          </dl>
        </section>
      </div>

    </div>
  );
}
