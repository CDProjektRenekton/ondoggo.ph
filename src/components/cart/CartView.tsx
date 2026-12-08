"use client";

import Image from "next/image";
import Link from "next/link";
import { QtyStepper } from "@/components/site/AddToCart";
import { PRODUCT, flavorById } from "@/lib/catalog";
import { formatPeso } from "@/lib/format";
import { SHIPPING_OPTIONS } from "@/lib/shipping";
import { cartCount, cartSubtotal, useCart } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

export const FLAVOR_SHOT: Record<string, string> = {
  "blueberry-cream": "/images/model-blueberry.jpg",
  "strawberry-milk": "/images/model-strawberry.jpg",
};

export function CartView() {
  const hydrated = useHydrated();
  const { lines, setQty, remove } = useCart();
  const count = cartCount(lines);
  const subtotal = cartSubtotal(lines);
  const paid = SHIPPING_OPTIONS.filter((s) => s.fee > 0).map((s) => s.fee);
  const shippingFrom = paid.length ? Math.min(...paid) : 0;
  const freePickup = SHIPPING_OPTIONS.some((s) => s.fee === 0);

  if (!hydrated) {
    return <div className="cart cart--loading" aria-busy="true" />;
  }

  if (lines.length === 0) {
    return (
      <div className="cart cart--empty">
        <div className="cart-empty">
          <div className="cart-empty__photo">
            <Image src="/images/box-top.jpg" alt="" fill sizes="(min-width: 900px) 40vw, 90vw" className="cover" />
          </div>
          <div className="cart-empty__copy">
            <h1 className="h-page">your box is empty.</h1>
            <p>Add a leash and we will pack it in the red box.</p>
            <Link href="/leash" className="btn btn--primary">
              See the leash
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cart">
      <h1 className="h-page cart__title">your cart.</h1>
      <div className="cart__grid">
        <ul className="cart-lines" aria-label="Items in your cart">
          {lines.map((l) => {
            const f = flavorById(l.flavor);
            return (
              <li key={l.flavor} className="cart-line">
                <div className="cart-line__photo">
                  <Image src={FLAVOR_SHOT[l.flavor]} alt="" fill sizes="160px" className="contain" />
                </div>
                <div className="cart-line__info">
                  <p className="cart-line__name">{PRODUCT.name}</p>
                  <p className="cart-line__flavor">
                    <span className="cart-line__swatch" style={{ "--a": f?.swatch[0], "--b": f?.swatch[1] } as React.CSSProperties} aria-hidden="true" />
                    {f?.name} <span className="cart-line__colorway">· {f?.colorway}</span>
                  </p>
                  <p className="cart-line__unit">{formatPeso(PRODUCT.price)} each</p>
                </div>
                <div className="cart-line__qty">
                  <QtyStepper value={l.qty} onChange={(n) => setQty(l.flavor, n)} label={`Quantity of ${f?.name}`} />
                  <button type="button" className="cart-line__remove" onClick={() => remove(l.flavor)}>
                    Remove<span className="sr-only"> {f?.name}</span>
                  </button>
                </div>
                <p className="cart-line__total">{formatPeso(l.qty * PRODUCT.price)}</p>
              </li>
            );
          })}
        </ul>

        <aside className="summary" aria-label="Order summary">
          <dl className="summary__rows">
            <div>
              <dt>
                Subtotal · {count} leash{count === 1 ? "" : "es"}
              </dt>
              <dd>{formatPeso(subtotal)}</dd>
            </div>
            <div>
              <dt>Shipping</dt>
              <dd>
                from {formatPeso(shippingFrom)}
                {freePickup && <span className="summary__sub">or free meet-up</span>}
              </dd>
            </div>
          </dl>
          <p className="summary__note">You choose delivery and pay by GCash or BDO transfer on the next page.</p>
          <Link href="/checkout" className="btn btn--primary btn--block">
            Check out · {formatPeso(subtotal)}
          </Link>
          <Link href="/leash" className="link-quiet summary__back">
            Keep shopping
          </Link>
        </aside>
      </div>
    </div>
  );
}
