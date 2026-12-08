// Delivery options shown at checkout.
//
// IMPORTANT: the fees and delivery windows below are placeholders that need to
// be confirmed by the ondoggo team before launch. Edit them here; the checkout
// page, the order emails and the server-side total all read from this list.

export type ShippingOption = {
  id: "pickup" | "metro-manila" | "luzon" | "visayas-mindanao";
  label: string;
  detail: string;
  fee: number;
  needsAddress: boolean;
};

export const SHIPPING_OPTIONS: ShippingOption[] = [
  {
    id: "metro-manila",
    label: "Metro Manila delivery",
    detail: "Usually 2–4 days after payment is confirmed",
    fee: 120,
    needsAddress: true,
  },
  {
    id: "luzon",
    label: "Luzon delivery",
    detail: "Usually 3–7 days after payment is confirmed",
    fee: 180,
    needsAddress: true,
  },
  {
    id: "visayas-mindanao",
    label: "Visayas & Mindanao delivery",
    detail: "Usually 5–10 days after payment is confirmed",
    fee: 220,
    needsAddress: true,
  },
  {
    id: "pickup",
    label: "Meet-up along Katipunan, Quezon City",
    detail: "We email you to set a time and place",
    fee: 0,
    needsAddress: false,
  },
];

export const shippingById = (id: string) =>
  SHIPPING_OPTIONS.find((o) => o.id === id);
