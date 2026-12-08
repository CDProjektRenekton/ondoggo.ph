"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { PRODUCT, flavorById } from "@/lib/catalog";
import { formatPeso } from "@/lib/format";
import { SHIPPING_OPTIONS, shippingById, type ShippingOption } from "@/lib/shipping";
import { PAYMENT_METHODS, SITE, type PaymentMethodId } from "@/lib/site";
import { cartSubtotal, useCart, usePacking } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";
import { MAX_PROOF_BYTES, PH_MOBILE, RECEIPT_KEY, normalizePhone, type OrderInput, type OrderReceipt, type OrderResult } from "@/lib/order";
import { FLAVOR_SHOT } from "./CartView";

type Errors = Record<string, string>;

/** Shrinks phone screenshots before upload so they stay well under the size limit. */
async function compress(file: File): Promise<File> {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type) || file.size < 600_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.84));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

function Field({
  name,
  label,
  error,
  hint,
  className = "",
  ...input
}: { name: string; label: string; error?: string; hint?: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`field ${className}`} data-invalid={error ? true : undefined}>
      <label htmlFor={id}>{label}</label>
      <input id={id} name={name} aria-invalid={error ? true : undefined} aria-describedby={described} {...input} />
      {hint && (
        <p id={`${id}-hint`} className="field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}

export function CheckoutForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const { lines, clear } = useCart();
  const play = usePacking((s) => s.play);
  const [ship, setShip] = useState<ShippingOption["id"]>("metro-manila");
  const [pay, setPay] = useState<PaymentMethodId>("gcash");
  const [proof, setProof] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const option = shippingById(ship)!;
  const subtotal = cartSubtotal(lines);
  const total = subtotal + option.fee;
  const method = PAYMENT_METHODS.find((p) => p.id === pay)!;

  if (!hydrated) return <div className="checkout checkout--loading" aria-busy="true" />;

  if (placed) {
    return (
      <div className="checkout checkout--placed">
        <p className="h-section">packing order {placed}…</p>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="checkout checkout--empty">
        <h1 className="h-page">nothing to check out yet.</h1>
        <Link href="/leash" className="btn btn--primary">
          See the leash
        </Link>
      </div>
    );
  }

  const focusFirst = (errs: Errors) => {
    const first = Object.keys(errs)[0];
    if (!first) return;
    const el = formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`);
    el?.focus();
  };

  const onProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setErrors((x) => {
      const next = { ...x };
      delete next.proof;
      return next;
    });
    if (!f) return setProof(null);
    const small = await compress(f);
    if (small.size > MAX_PROOF_BYTES) {
      setProof(null);
      e.target.value = "";
      setErrors((x) => ({ ...x, proof: "That file is over 4 MB. Please choose a smaller screenshot." }));
      return;
    }
    setProof(small);
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const v = (k: string) => String(fd.get(k) ?? "").trim();
    const order: OrderInput = {
      contact: { name: v("contact.name"), email: v("contact.email"), phone: v("contact.phone") },
      delivery: option.needsAddress
        ? {
            method: ship,
            street: v("delivery.street"),
            barangay: v("delivery.barangay"),
            city: v("delivery.city"),
            province: v("delivery.province"),
            zip: v("delivery.zip"),
            landmark: v("delivery.landmark"),
          }
        : { method: ship },
      payment: { method: pay, reference: v("payment.reference") || undefined },
      notes: v("notes") || undefined,
      lines,
      company: v("company"),
    };

    // quick checks here; the server checks everything again
    const errs: Errors = {};
    if (order.contact.name.length < 2) errs["contact.name"] = "Please enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(order.contact.email)) errs["contact.email"] = "Please enter a valid email address.";
    if (!PH_MOBILE.test(normalizePhone(order.contact.phone))) errs["contact.phone"] = "Please enter a PH mobile number, like 0917 123 4567.";
    if (option.needsAddress) {
      for (const [k, label] of [
        ["street", "street address"],
        ["barangay", "barangay"],
        ["city", "city or municipality"],
        ["province", "province"],
      ] as const)
        if (!order.delivery[k]) errs[`delivery.${k}`] = `Please enter your ${label}.`;
      if (order.delivery.zip && !/^\d{4}$/.test(order.delivery.zip)) errs["delivery.zip"] = "ZIP codes have 4 digits.";
    }
    setErrors(errs);
    setServerError(null);
    if (Object.keys(errs).length) return focusFirst(errs);

    setBusy(true);
    const body = new FormData();
    body.set("order", JSON.stringify(order));
    if (proof) body.set("proof", proof, proof.name);
    try {
      const res = await fetch("/api/orders", { method: "POST", body });
      const json = (await res.json().catch(() => null)) as (OrderResult & { error?: string; fields?: Errors }) | null;
      if (!res.ok || !json?.ok) {
        setServerError(json?.error ?? "Something went wrong. Please try again.");
        if (json?.fields) {
          setErrors(json.fields);
          focusFirst(json.fields);
        }
        setBusy(false);
        return;
      }
      const receipt: OrderReceipt = {
        orderId: json.orderId,
        name: order.contact.name,
        email: order.contact.email,
        lines,
        subtotal: json.subtotal,
        shipping: json.shipping,
        total: json.total,
        shippingLabel: option.label,
        payment: pay,
        proofSent: Boolean(proof),
        emailed: json.emailed,
      };
      sessionStorage.setItem(RECEIPT_KEY, JSON.stringify(receipt));
      setPlaced(json.orderId);
      play({
        kind: "order",
        flavor: lines[0].flavor,
        orderId: json.orderId,
        onDone: () => {
          router.push("/checkout/thanks");
          clear();
        },
      });
    } catch {
      setServerError(`We could not reach the shop. Check your connection and try again, or email ${SITE.email}.`);
      setBusy(false);
    }
  };

  return (
    <div className="checkout">
      <h1 className="h-page checkout__title">checkout.</h1>
      <div className="checkout__grid">
        <form ref={formRef} id="checkout-form" className="checkout__form" onSubmit={onSubmit} noValidate>
          {serverError && (
            <div className="alert" role="alert">
              {serverError}
            </div>
          )}

          <fieldset className="step">
            <legend className="step__title">
              <span aria-hidden="true">1</span> Contact
            </legend>
            <div className="step__grid">
              <Field name="contact.name" label="Full name" autoComplete="name" required error={errors["contact.name"]} className="span-2" />
              <Field name="contact.email" label="Email" type="email" autoComplete="email" inputMode="email" required error={errors["contact.email"]} hint="Your order confirmation goes here." />
              <Field name="contact.phone" label="Mobile number" type="tel" autoComplete="tel" inputMode="tel" placeholder="0917 123 4567" required error={errors["contact.phone"]} hint="For the courier." />
            </div>
          </fieldset>

          <fieldset className="step">
            <legend className="step__title">
              <span aria-hidden="true">2</span> Delivery
            </legend>
            <div className="choices" role="radiogroup" aria-label="Delivery option">
              {SHIPPING_OPTIONS.map((s) => (
                <label key={s.id} className="choice" data-active={ship === s.id || undefined}>
                  <input type="radio" name="delivery.method" value={s.id} checked={ship === s.id} onChange={() => setShip(s.id)} />
                  <span className="choice__main">
                    <span className="choice__label">{s.label}</span>
                    <span className="choice__detail">{s.detail}</span>
                  </span>
                  <span className="choice__price">{s.fee ? formatPeso(s.fee) : "Free"}</span>
                </label>
              ))}
            </div>
            {option.needsAddress && (
              <div className="step__grid">
                <Field name="delivery.street" label="House no., street, building" autoComplete="address-line1" required error={errors["delivery.street"]} className="span-2" />
                <Field name="delivery.barangay" label="Barangay" autoComplete="address-line2" required error={errors["delivery.barangay"]} />
                <Field name="delivery.city" label="City or municipality" autoComplete="address-level2" required error={errors["delivery.city"]} />
                <Field name="delivery.province" label="Province" autoComplete="address-level1" required error={errors["delivery.province"]} />
                <Field name="delivery.zip" label="ZIP code (optional)" autoComplete="postal-code" inputMode="numeric" maxLength={4} error={errors["delivery.zip"]} />
                <Field name="delivery.landmark" label="Landmark (optional)" error={errors["delivery.landmark"]} className="span-2" />
              </div>
            )}
          </fieldset>

          <fieldset className="step">
            <legend className="step__title">
              <span aria-hidden="true">3</span> Payment
            </legend>
            <div className="choices choices--row" role="radiogroup" aria-label="Payment method">
              {PAYMENT_METHODS.map((p) => (
                <label key={p.id} className="choice" data-active={pay === p.id || undefined}>
                  <input type="radio" name="payment.method" value={p.id} checked={pay === p.id} onChange={() => setPay(p.id)} />
                  <span className="choice__main">
                    <span className="choice__label">{p.label}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="qr">
              <div className="qr__poster">
                <Image src={method.qr} alt={`OnDogGo ${method.label} QR code`} width={900} height={1268} sizes="(min-width: 900px) 280px, 70vw" />
              </div>
              <div className="qr__copy">
                <p className="qr__amount">
                  Send exactly <strong>{formatPeso(total)}</strong>
                </p>
                <p>{method.note}</p>
                <p className="qr__tip">
                  On your phone? Save the QR, then upload it from the QR scanner in your {pay === "gcash" ? "GCash" : "bank"} app.
                </p>
                <a href={method.qr} download={`ondoggo-${method.id}-qr.png`} className="link-quiet">
                  Save the QR image
                </a>
                <Field name="payment.reference" label="Reference number (optional)" autoComplete="off" error={errors["payment.reference"]} />
                <div className="field" data-invalid={errors.proof ? true : undefined}>
                  <label htmlFor="proof">Payment screenshot (optional)</label>
                  <input id="proof" name="proof" type="file" accept="image/*,application/pdf" onChange={onProof} aria-describedby="proof-hint" />
                  <p id="proof-hint" className="field__hint">
                    {proof ? `${proof.name} · ${(proof.size / 1024).toFixed(0)} KB` : "Upload it now, or reply to our email with it later. Up to 4 MB."}
                  </p>
                  {errors.proof && <p className="field__error">{errors.proof}</p>}
                </div>
              </div>
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="notes">Notes for us (optional)</label>
            <textarea id="notes" name="notes" rows={3} maxLength={600} />
          </div>

          {/* honeypot: hidden from people and screen readers */}
          <div className="hp" aria-hidden="true">
            <label>
              Company
              <input name="company" tabIndex={-1} autoComplete="off" />
            </label>
          </div>

          <button type="submit" className="btn btn--primary btn--block checkout__submit" disabled={busy}>
            {busy ? "Placing your order…" : `Place order · ${formatPeso(total)}`}
          </button>
          <p className="checkout__fine">
            We use your details only to confirm and deliver this order. Your order is confirmed once we have checked your payment.
          </p>
        </form>

        <aside className="summary summary--sticky" aria-label="Order summary">
          <ul className="summary__lines">
            {lines.map((l) => (
              <li key={l.flavor}>
                <span className="summary__thumb">
                  <Image src={FLAVOR_SHOT[l.flavor]} alt="" fill sizes="64px" className="contain" />
                  <span className="summary__qty">{l.qty}</span>
                </span>
                <span className="summary__name">
                  {PRODUCT.shortName}
                  <span>{flavorById(l.flavor)?.name}</span>
                </span>
                <span>{formatPeso(l.qty * PRODUCT.price)}</span>
              </li>
            ))}
          </ul>
          <dl className="summary__rows">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatPeso(subtotal)}</dd>
            </div>
            <div>
              <dt>Shipping</dt>
              <dd>{option.fee ? formatPeso(option.fee) : "Free"}</dd>
            </div>
            <div className="summary__total">
              <dt>Total</dt>
              <dd>{formatPeso(total)}</dd>
            </div>
          </dl>
          <Link href="/cart" className="link-quiet summary__back">
            Edit cart
          </Link>
        </aside>
      </div>
    </div>
  );
}
