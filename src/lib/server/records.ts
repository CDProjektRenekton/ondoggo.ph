// Saving orders and contact messages from the storefront. Server-only.
// Both are best-effort: if the database is down, the email still goes out.

import "server-only";
import { dbConfigured, q, tx } from "./db";

export type NewOrder = {
  id: string;
  name: string;
  email: string;
  phone: string;
  shippingMethod: string;
  shippingLabel: string;
  shippingFee: number;
  address: Record<string, string | undefined> | null;
  paymentMethod: string;
  paymentReference?: string;
  proofUploaded: boolean;
  lines: { flavor: string; qty: number; price: number }[];
  subtotal: number;
  total: number;
  notes?: string;
};

/** Returns true when the order is safely in the database. */
export async function saveOrder(o: NewOrder) {
  if (!dbConfigured()) return false;
  try {
    await tx([
      {
        text: `insert into orders (id, customer_name, customer_email, customer_phone, shipping_method, shipping_label, shipping_fee, address,
                 payment_method, payment_reference, proof_uploaded, lines, items, subtotal, total, notes)
               values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12::jsonb, $13, $14, $15, $16)`,
        params: [
          o.id,
          o.name,
          o.email,
          o.phone,
          o.shippingMethod,
          o.shippingLabel,
          o.shippingFee,
          o.address ? JSON.stringify(o.address) : null,
          o.paymentMethod,
          o.paymentReference || null,
          o.proofUploaded,
          JSON.stringify(o.lines),
          o.lines.reduce((n, l) => n + l.qty, 0),
          o.subtotal,
          o.total,
          o.notes || null,
        ],
      },
      { text: "insert into order_events (order_id, actor, to_status, note) values ($1, 'customer', 'pending', 'Order placed on the website')", params: [o.id] },
    ]);
    return true;
  } catch (e) {
    console.error(`[orders] could not save ${o.id}`, e);
    return false;
  }
}

export async function markOrderEmailed(id: string) {
  await q("update orders set emailed = true where id = $1", [id]).catch((e) => console.error("[orders] mark emailed", e));
}

/** Returns the new message id, or null. */
export async function saveMessage(m: { name: string; email: string; message: string }) {
  if (!dbConfigured()) return null;
  try {
    const [row] = await q<{ id: string }>("insert into contact_messages (name, email, message) values ($1, $2, $3) returning id", [m.name, m.email, m.message]);
    return row?.id ?? null;
  } catch (e) {
    console.error("[contact] could not save message", e);
    return null;
  }
}

export async function markMessageEmailed(id: string) {
  await q("update contact_messages set emailed = true where id = $1", [id]).catch((e) => console.error("[contact] mark emailed", e));
}
