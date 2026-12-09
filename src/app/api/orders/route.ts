import { randomBytes } from "node:crypto";
import { z } from "zod";
import { FLAVORS, PRODUCT, flavorById } from "@/lib/catalog";
import { SHIPPING_OPTIONS, shippingById } from "@/lib/shipping";
import { PAYMENT_METHODS, SITE } from "@/lib/site";
import { formatPeso } from "@/lib/format";
import { esc, letter, mailConfigured, mailFrom, notifyTo, transport } from "@/lib/mail";
import { MAX_PROOF_BYTES, PH_MOBILE, normalizePhone, type OrderResult } from "@/lib/order";
import { markOrderEmailed, saveOrder } from "@/lib/server/records";

export const runtime = "nodejs";

const flavorIds = FLAVORS.map((f) => f.id) as [string, ...string[]];
const shipIds = SHIPPING_OPTIONS.map((s) => s.id) as [string, ...string[]];
const payIds = PAYMENT_METHODS.map((p) => p.id) as [string, ...string[]];
const text = (max: number) => z.string().trim().max(max);

const Order = z
  .object({
    contact: z.object({
      name: text(80).min(2, "Please enter your full name."),
      email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(120),
      phone: z
        .string()
        .transform(normalizePhone)
        .refine((s) => PH_MOBILE.test(s), "Please enter a PH mobile number, like 0917 123 4567."),
    }),
    delivery: z.object({
      method: z.enum(shipIds),
      street: text(160).optional(),
      barangay: text(80).optional(),
      city: text(80).optional(),
      province: text(80).optional(),
      zip: z.string().trim().regex(/^\d{4}$/, "ZIP codes have 4 digits.").optional().or(z.literal("")),
      landmark: text(160).optional(),
    }),
    payment: z.object({ method: z.enum(payIds), reference: text(60).optional() }),
    notes: text(600).optional(),
    lines: z
      .array(z.object({ flavor: z.enum(flavorIds), qty: z.number().int().min(1).max(PRODUCT.maxPerOrder) }))
      .min(1, "Your cart is empty.")
      .max(FLAVORS.length),
    company: z.string().max(0).optional(),
  })
  .superRefine((o, ctx) => {
    const ship = shippingById(o.delivery.method);
    if (ship?.needsAddress) {
      for (const k of ["street", "barangay", "city", "province"] as const) {
        if (!o.delivery[k]) ctx.addIssue({ code: "custom", path: ["delivery", k], message: "Required for delivery." });
      }
    }
    const count = o.lines.reduce((n, l) => n + l.qty, 0);
    if (count > PRODUCT.maxPerOrder)
      ctx.addIssue({ code: "custom", path: ["lines"], message: `Up to ${PRODUCT.maxPerOrder} leashes per order, please.` });
  });

// best-effort throttle; each serverless instance keeps its own window
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 8;
}

function newOrderId() {
  const d = new Date(Date.now() + 8 * 3600_000); // Manila date
  const ymd = d.toISOString().slice(2, 10).replace(/-/g, "");
  const tail = randomBytes(3).toString("hex").toUpperCase();
  return `ODG-${ymd}-${tail}`;
}

const bad = (status: number, error: string, fields?: Record<string, string>) => Response.json({ ok: false, error, fields }, { status });

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return bad(429, "Too many orders from this connection. Please wait a few minutes and try again.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bad(400, "We could not read that order. Please try again.");
  }

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("order") ?? ""));
  } catch {
    return bad(400, "We could not read that order. Please try again.");
  }

  const parsed = Order.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[issue.path.join(".")] ??= issue.message;
    if (fields.company !== undefined) return Response.json({ ok: true, orderId: "ODG-0", subtotal: 0, shipping: 0, total: 0, emailed: false });
    return bad(422, "Please check the highlighted fields.", fields);
  }
  const o = parsed.data;

  const proof = form.get("proof");
  let attachment: { filename: string; content: Buffer; contentType: string } | undefined;
  if (proof instanceof File && proof.size > 0) {
    if (proof.size > MAX_PROOF_BYTES) return bad(413, "The payment screenshot is over 4 MB. Please upload a smaller image.");
    if (!/^image\/(png|jpe?g|webp|heic|heif)$|^application\/pdf$/.test(proof.type))
      return bad(415, "Please upload the payment proof as an image or PDF.");
    attachment = { filename: `payment-proof-${proof.name || "upload"}`.slice(0, 80), content: Buffer.from(await proof.arrayBuffer()), contentType: proof.type };
  }

  // amounts always come from the catalog, never from the browser
  const ship = shippingById(o.delivery.method)!;
  const subtotal = o.lines.reduce((n, l) => n + l.qty * PRODUCT.price, 0);
  const total = subtotal + ship.fee;
  const orderId = newOrderId();
  const pay = PAYMENT_METHODS.find((p) => p.id === o.payment.method)!;

  const rows = o.lines
    .map((l) => `<tr><td style="padding:6px 0">${esc(PRODUCT.name)}, ${esc(flavorById(l.flavor)?.name ?? l.flavor)} × ${l.qty}</td><td align="right">${formatPeso(l.qty * PRODUCT.price)}</td></tr>`)
    .join("");
  const totals = `<table role="presentation" width="100%" style="font-size:15px;border-collapse:collapse">${rows}
<tr><td style="padding:6px 0;border-top:1px solid #eadbc8">Shipping · ${esc(ship.label)}</td><td align="right" style="border-top:1px solid #eadbc8">${ship.fee ? formatPeso(ship.fee) : "Free"}</td></tr>
<tr><td style="padding:8px 0;font-weight:bold;font-size:17px">Total</td><td align="right" style="font-weight:bold;font-size:17px">${formatPeso(total)}</td></tr></table>`;
  const d = o.delivery;
  const address = ship.needsAddress
    ? [d.street, d.barangay, d.city, d.province, d.zip].filter(Boolean).map((s) => esc(String(s))).join(", ") + (d.landmark ? `<br>Landmark: ${esc(d.landmark)}` : "")
    : "Meet-up; we will email to set a time and place.";

  const shopHtml = letter(
    `New order ${orderId}`,
    `<p style="margin:0 0 16px">${esc(o.contact.name)} · <a href="mailto:${esc(o.contact.email)}">${esc(o.contact.email)}</a> · ${esc(o.contact.phone)}</p>
${totals}
<p style="margin:16px 0 4px"><b>Delivery</b><br>${esc(ship.label)}<br>${address}</p>
<p style="margin:12px 0 4px"><b>Payment</b><br>${esc(pay.label)}${o.payment.reference ? ` · reference ${esc(o.payment.reference)}` : ""}<br>${attachment ? "Proof of payment attached." : "No proof uploaded yet."}</p>
${o.notes ? `<p style="margin:12px 0 4px"><b>Notes</b><br>${esc(o.notes)}</p>` : ""}`,
  );

  const customerHtml = letter(
    `Thank woo, ${esc(o.contact.name.split(" ")[0])}!`,
    `<p style="margin:0 0 16px">We got your order <b>${orderId}</b>. Here is what you ordered:</p>
${totals}
<p style="margin:16px 0 8px"><b>Paying by ${esc(pay.label)}</b><br>${attachment ? "Thanks for sending your payment screenshot. We will check it and email you when your order is confirmed." : `Please send exactly <b>${formatPeso(total)}</b> using the QR code on the checkout page, then reply to this email with your receipt screenshot.`}</p>
<p style="margin:12px 0 8px"><b>${esc(ship.label)}</b><br>${address}<br>${esc(ship.detail)}.</p>
<p style="margin:16px 0 0">Questions? Just reply to this email.<br>Be OnDogGo Everyday.</p>`,
  );

  const text = `Order ${orderId}\n${o.lines.map((l) => `${flavorById(l.flavor)?.name} x ${l.qty}`).join("\n")}\nShipping: ${ship.label} ${formatPeso(ship.fee)}\nTotal: ${formatPeso(total)}\nPayment: ${pay.label}`;

  if (!mailConfigured() && process.env.NODE_ENV === "production") {
    return bad(503, `Online orders are not open yet. Please message us at ${SITE.email} to order.`);
  }

  // saved for the admin dashboard before anything is emailed
  const saved = await saveOrder({
    id: orderId,
    name: o.contact.name,
    email: o.contact.email,
    phone: o.contact.phone,
    shippingMethod: ship.id,
    shippingLabel: ship.label,
    shippingFee: ship.fee,
    address: ship.needsAddress ? { street: d.street, barangay: d.barangay, city: d.city, province: d.province, zip: d.zip, landmark: d.landmark } : null,
    paymentMethod: pay.id,
    paymentReference: o.payment.reference,
    proofUploaded: Boolean(attachment),
    lines: o.lines.map((l) => ({ flavor: l.flavor, qty: l.qty, price: PRODUCT.price })),
    subtotal,
    total,
    notes: o.notes,
  });

  if (!mailConfigured()) {
    console.info(`[orders] SMTP not configured; order ${orderId} not emailed.\n${text}`);
    return Response.json({ ok: true, orderId, subtotal, shipping: ship.fee, total, emailed: false } satisfies OrderResult);
  }

  try {
    const mail = transport();
    await mail.sendMail({
      from: mailFrom(),
      to: notifyTo(),
      replyTo: o.contact.email,
      subject: `New order ${orderId} · ${formatPeso(total)} · ${o.contact.name}`,
      html: shopHtml,
      text: `${text}\nCustomer: ${o.contact.name} ${o.contact.email} ${o.contact.phone}`,
      attachments: attachment ? [attachment] : undefined,
    });
    await mail
      .sendMail({
        from: mailFrom(),
        to: o.contact.email,
        replyTo: notifyTo(),
        subject: `Your OnDogGo order ${orderId}`,
        html: customerHtml,
        text,
      })
      .catch((e) => console.error(`[orders] confirmation to customer failed for ${orderId}`, e));
  } catch (e) {
    console.error(`[orders] could not send order ${orderId}`, e);
    // the order is in the admin dashboard, so the customer does not need to order again
    if (saved) return Response.json({ ok: true, orderId, subtotal, shipping: ship.fee, total, emailed: false } satisfies OrderResult);
    return bad(502, `We could not send your order just now. Please try again, or email us at ${SITE.email}.`);
  }

  if (saved) await markOrderEmailed(orderId);
  return Response.json({ ok: true, orderId, subtotal, shipping: ship.fee, total, emailed: true } satisfies OrderResult);
}
