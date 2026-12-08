export const SITE = {
  name: "ondoggo",
  legalName: "OnDogGo",
  tagline: "Your all-in-one leash",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://ondoggo.ph",
  email: "ondoggoph@gmail.com",
  address: "Katipunan Avenue, Brgy. Loyola Heights, Quezon City, Metro Manila 1108",
  social: {
    instagram: { handle: "@ondoggoph", url: "https://www.instagram.com/ondoggoph/" },
    tiktok: { handle: "@ondoggoph", url: "https://www.tiktok.com/@ondoggoph" },
    // Set the Facebook page URL here to show it in the footer.
    facebook: { handle: "OnDogGo PH", url: null as string | null },
  },
} as const;

export const PAYMENT_METHODS = [
  {
    id: "gcash",
    label: "GCash",
    qr: "/pay/gcash.png",
    note: "Scan with the GCash app, pay the exact total, then upload the receipt screenshot.",
  },
  {
    id: "bdo",
    label: "BDO bank transfer",
    qr: "/pay/bdo.png",
    note: "Scan with BDO Online or any InstaPay-enabled bank app, pay the exact total, then upload the receipt screenshot.",
  },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]["id"];
