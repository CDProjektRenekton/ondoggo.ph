// Shared order shape. The browser sends this as JSON inside multipart form
// data; the server validates it again and recomputes every amount.

import type { FlavorId } from "./catalog";
import type { PaymentMethodId } from "./site";
import type { ShippingOption } from "./shipping";

export type OrderInput = {
  contact: { name: string; email: string; phone: string };
  delivery: {
    method: ShippingOption["id"];
    street?: string;
    barangay?: string;
    city?: string;
    province?: string;
    zip?: string;
    landmark?: string;
  };
  payment: { method: PaymentMethodId; reference?: string };
  notes?: string;
  lines: { flavor: FlavorId; qty: number }[];
  /** Honeypot: real people never see or fill this. */
  company?: string;
};

export type OrderResult = {
  ok: true;
  orderId: string;
  subtotal: number;
  shipping: number;
  total: number;
  emailed: boolean;
};

export type OrderReceipt = {
  orderId: string;
  name: string;
  email: string;
  lines: { flavor: FlavorId; qty: number }[];
  subtotal: number;
  shipping: number;
  total: number;
  shippingLabel: string;
  payment: PaymentMethodId;
  proofSent: boolean;
  emailed: boolean;
};

export const RECEIPT_KEY = "ondoggo-last-order";

/** Philippine mobile numbers: 09XXXXXXXXX or +639XXXXXXXXX, spaces and dashes allowed. */
export const PH_MOBILE = /^(\+?63|0)9\d{9}$/;
export const normalizePhone = (s: string) => s.replace(/[\s()-]/g, "");

export const MAX_PROOF_BYTES = 4 * 1024 * 1024;
