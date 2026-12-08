# ondoggo.ph

The website for **ondoggo**, the all-in-one leash: a retractable leash with an LED flashlight, foldable bowl, kibble storage and waste-bag dispenser in one handle.

Built with Next.js (App Router), React Three Fiber for the 3D leash and packaging, GSAP ScrollTrigger for the scroll-driven tour, and Nodemailer for order emails.

## Pages

| Route | What it does |
| --- | --- |
| `/` | Red-studio hero with the 3D leash, then a pinned, scroll-scrubbed five-stop tour (leash, LED flashlight at night, foldable bowl, kibble storage, waste-bag dispenser), what's in the box, flavors and photos from the field. |
| `/leash` | Product page. A sticky 3D viewer you can drag to turn, with one chapter per feature that plays its animation as you scroll (or from the chips), buy box, specs, user manual and FAQ. Includes Product and FAQ structured data. |
| `/cart` | Cart with quantities per colourway. |
| `/checkout` | Contact, delivery (Metro Manila / Luzon / Visayas & Mindanao / Katipunan meet-up), GCash or BDO QR payment with the exact total and an optional payment screenshot. |
| `/checkout/thanks` | Order recap and next steps. |
| `/about` | The story so far and a contact form. |

Adding to cart plays a 3D film of the leash being packed into the official red mailer box, which then flies into the cart. Placing an order packs the box and prints the order label on it. Both skip on click or key press and are replaced by a simple message when the visitor prefers reduced motion.

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in SMTP to actually send email
npm run dev
```

Without SMTP settings, orders and contact messages are printed to the terminal in development. In production the checkout refuses orders until SMTP is configured, so no order is silently lost.

## Environment variables

See `.env.example`.

| Name | Required | Notes |
| --- | --- | --- |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | yes, to send email | For Gmail, use `smtp.gmail.com`, port `465`, and an App Password (not the account password). |
| `SMTP_SECURE` | no | `true` for port 465, `false` for 587 (STARTTLS). Defaults from the port. |
| `MAIL_FROM` | no | Sender, e.g. `ondoggo <ondoggoph@gmail.com>`. Defaults to `SMTP_USER`. |
| `ORDER_NOTIFY_TO` | no | Inbox for new orders and contact messages. Defaults to `ondoggoph@gmail.com`. |
| `NEXT_PUBLIC_SITE_URL` | no | Defaults to `https://ondoggo.ph`. |

## Deploy on Vercel

1. Import the GitHub repository in Vercel (framework preset: Next.js, no build settings to change).
2. Add the environment variables above under Project → Settings → Environment Variables.
3. Add the `ondoggo.ph` domain under Project → Settings → Domains.

Payment screenshots are compressed in the browser and capped at 4 MB to stay under Vercel's request size limit.

## Where to change things

| What | File |
| --- | --- |
| Price, colourways, max per order | `src/lib/catalog.ts` |
| Shipping options and fees | `src/lib/shipping.ts` |
| Email, address, socials, payment QR codes | `src/lib/site.ts` (QR images in `public/pay/`) |
| Feature copy and manual steps | `src/lib/features.ts` |
| Home tour timing and camera poses | `src/components/home/HomeStage.tsx` |
| Product page feature animations | `src/components/product/motion.ts` |
| 3D leash model | `src/components/three/Leash.tsx`, `geometry.ts`, `palette.ts` |
| Packaging and packing film | `src/components/three/MailerBox.tsx`, `src/components/packing/` |
| Order emails | `src/app/api/orders/route.ts`, `src/lib/mail.ts` |

## Before launch

- **Shipping fees and delivery times** in `src/lib/shipping.ts` are placeholders. Confirm them.
- **Facebook page URL**: set `SITE.social.facebook.url` in `src/lib/site.ts` to show it in the footer.
- **Stock**: `PRODUCT.availability` in `src/lib/catalog.ts` is "InStock".
- **Photos with people**: the expo and Prototype Fest photos show visitors. Check you are happy to publish them.
