import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ProductExperience } from "@/components/product/ProductExperience";
import { FLAVORS, PRODUCT } from "@/lib/catalog";
import { SHIPPING_OPTIONS } from "@/lib/shipping";
import { SITE } from "@/lib/site";
import { formatPeso } from "@/lib/format";

export const metadata: Metadata = {
  title: "The OnDogGo All-In-One Leash",
  description:
    "One compact, hand-friendly tool that replaces the five things you used to carry on every walk: a retractable leash, poop bag dispenser, foldable bowl, food storage, and an LED flashlight. ₱1,499 flat.",
  alternates: { canonical: "/leash" },
  openGraph: { images: [{ url: "/images/model-strawberry-hand.jpg", width: 1080, height: 1080 }] },
};

const SPECS: [string, string][] = [
  ["Leash length", "5 meters retractable, with a one-button lock and a metal snap hook"],
  ["Weight", "Lightweight, hand-friendly"],
  ["Material", "Durable ABS"],
  ["Battery", "Replaceable: two AAA batteries for the LED flashlight"],
  ["Colors", `Red & Navy Blue: ${FLAVORS.map((f) => `${f.name} (${f.colorway.toLowerCase()})`).join(", ")}`],
  ["First", "Philippines' first complete leash system"],
  ["Bowl", "Detachable, with foldable silicone walls, for water or food"],
  ["Food storage", "Compartment with a flip lid, for dry food and treats"],
  ["Poop bags", "Built-in dispenser in the grip, refillable; one roll in the box"],
  ["Packaging", "OnDogGo mailer box, 10 × 7 × 4 in, with the user manual"],
];

const GALLERY = [
  { src: "/images/bowl-detach.jpg", alt: "A hand holding the leash while the other holds the detached bowl", w: 1400, h: 2100 },
  { src: "/images/hook-detail.jpg", alt: "Close-up of the metal snap hook against the drum", w: 1400, h: 2100 },
  { src: "/images/blueprint.jpg", alt: "The OnDogGo leash drawn as a labelled diagram of every feature", w: 1800, h: 1800 },
  { src: "/images/box-bag-leash.jpg", alt: "The Blueberry Cream leash with the red mailer box and a paper bag", w: 1400, h: 2100 },
];

const pickup = SHIPPING_OPTIONS.find((s) => s.id === "pickup");

const FAQ: { q: string; a: string }[] = [
  {
    q: "How do I pay?",
    a: "By GCash or BDO bank transfer. At checkout you get the QR code and the exact amount to send. Upload a screenshot of your payment if you can, and we confirm your order by email once it is in.",
  },
  {
    q: "How long does delivery take?",
    a: SHIPPING_OPTIONS.filter((s) => s.needsAddress)
      .map((s) => `${s.label}: ${formatPeso(s.fee)}, ${s.detail.toLowerCase()}.`)
      .join(" "),
  },
  {
    q: "Can I pick it up instead?",
    a: pickup ? `Yes. Choose “${pickup.label}” at checkout and we will email you to set a time and place. It is free.` : "Message us and we will sort it out.",
  },
  {
    q: "What can I put in the kibble compartment?",
    a: "Dry food and treats only. It twists off for refilling and cleaning.",
  },
  {
    q: "What batteries does the flashlight use?",
    a: "Two AAA batteries. They sit under the cover on top of the handle; pull the tab to open it.",
  },
  {
    q: "How do I refill the waste bags?",
    a: "Twist off the bottom cover of the grip, drop in a new roll, thread the first bag through the hole in the cover and twist the cover back on.",
  },
  {
    q: "How do I clean the bowl?",
    a: "Twist it off, rinse it, dry it, fold it flat and twist it back on. Line up the arrows when you reattach it.",
  },
];

export default function LeashPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: PRODUCT.name,
    description: metadata.description,
    brand: { "@type": "Brand", name: "OnDogGo" },
    image: [`${SITE.url}/images/model-blueberry.jpg`, `${SITE.url}/images/model-strawberry.jpg`, `${SITE.url}/images/both-flavors.jpg`],
    sku: PRODUCT.id,
    color: FLAVORS.map((f) => f.name).join(", "),
    offers: {
      "@type": "Offer",
      price: PRODUCT.price,
      priceCurrency: PRODUCT.currency,
      availability: PRODUCT.availability,
      url: `${SITE.url}/leash`,
      seller: { "@type": "Organization", name: SITE.legalName },
    },
  };
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, "\\u003c") }} />

      <ProductExperience />

      <section className="gallery" aria-label="Photos">
        {GALLERY.map((g) => (
          <figure key={g.src} className="gallery__item" style={{ aspectRatio: `${g.w} / ${g.h}` }}>
            <Image src={g.src} alt={g.alt} fill sizes="(min-width: 900px) 25vw, 50vw" className="cover" />
          </figure>
        ))}
      </section>

      <section className="specs" aria-labelledby="specs-title">
        <h2 id="specs-title" className="h-section">
          the details.
        </h2>
        <dl className="specs__list">
          {SPECS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          <div>
            <dt>Price</dt>
            <dd>{formatPeso(PRODUCT.price)}</dd>
          </div>
        </dl>
        <figure className="specs__manual">
          <Image
            src="/images/user-manual.jpg"
            alt="The OnDogGo user manual: numbered drawings for the bowl, flashlight, lock, leash, kibble storage and waste bags"
            width={1800}
            height={2557}
            sizes="(min-width: 900px) 34vw, 90vw"
          />
          <figcaption>The user manual that comes in the box.</figcaption>
        </figure>
      </section>

      <section className="faq" aria-labelledby="faq-title">
        <h2 id="faq-title" className="h-section">
          questions.
        </h2>
        <div className="faq__list">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
          <p className="faq__more">
            Something else? Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a> or see{" "}
            <Link href="/about#contact">our contact form</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
