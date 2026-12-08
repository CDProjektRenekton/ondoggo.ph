import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ContactForm } from "@/components/about/ContactForm";
import { PhFlag, SocialList } from "@/components/site/Social";
import { PRODUCT } from "@/lib/catalog";
import { formatPeso } from "@/lib/format";

export const metadata: Metadata = {
  title: "About",
  description:
    "We built OnDogGo because pet care should not be an inconvenience. Make pet care easier for modern pet parents: one tool, five features.",
  alternates: { canonical: "/about" },
};

const STORY = [
  {
    when: "April 2026",
    title: "Prototype Fest, Ateneo de Manila",
    body: "The OnDogGo prototype went on a table under a blue tent at Prototype Fest at the Ateneo de Manila University. People clicked the lock, flicked open the bowl and told us what they would change.",
    photo: { src: "/images/prototype-fest-table.jpg", alt: "Visitors talking with the OnDogGo team at the Prototype Fest booth", w: 1400, h: 933 },
  },
  {
    when: "Pre-orders",
    title: "two flavors, one red box",
    body: "We settled on Blueberry Cream and Strawberry Milk, designed the red mailer box with every feature printed inside the lid, and opened pre-orders.",
    photo: { src: "/images/poodle-on-box.jpg", alt: "A brown poodle sitting on top of a red OnDogGo box", w: 1400, h: 2100 },
  },
  {
    when: "November 14–15, 2026",
    title: "booth #28, UPTC Business Expo",
    body: "Our first expo, at the UP Town Center Amphitheatre on Katipunan. Two days of pawrents, poodles, photo-booth prints and a lot of leashes leaving in red boxes.",
    photo: { src: "/images/uptc-booth.jpg", alt: "The OnDogGo booth at the UPTC Business Expo with a standee and both colourways on display", w: 1400, h: 2100 },
  },
  {
    when: "Now",
    title: "ondoggo.ph",
    body: "Order online, pay by GCash or BDO, and we pack every leash in the red box, the same way we did at the booth.",
  },
];

const STATS = [
  { value: "1", unit: "tool", note: "five features" },
  { value: formatPeso(PRODUCT.price), unit: "flat", note: "no surprises" },
  { value: "5m", unit: "", note: "of smooth retractable" },
];

export default function AboutPage() {
  return (
    <>
      <section className="about-hero" aria-labelledby="about-title">
        <div className="about-hero__copy">
          <p className="label about-hero__eyebrow">Our Story</p>
          <h1 id="about-title" className="h-page">
            We built OnDogGo because pet care should not be an inconvenience.
          </h1>
          <p className="about-hero__lede">
            OnDogGo started on a regular walk, with a regular problem. A leash in one hand, a roll of poop bags in a
            pocket, a bowl stuffed in a bag, kibble in a container, and a phone flashlight held in the mouth for the walk
            home. Something always got forgotten. Something always felt like too much.
          </p>
        </div>
        <div className="about-hero__photo">
          <Image
            src="/images/poodle-portrait.jpg"
            alt="A brown toy poodle with its tongue out, sitting on the red studio set"
            fill
            priority
            sizes="(min-width: 900px) 45vw, 100vw"
            className="cover"
          />
        </div>
      </section>

      <section className="mission" aria-labelledby="mission-title">
        <blockquote className="mission__quote">
          <p>We treat our dogs as family. The things we carry for them should feel that simple.</p>
        </blockquote>
        <div className="mission__body">
          <p className="label">Our mission</p>
          <h2 id="mission-title" className="h-section">
            Make pet care easier for modern pet parents.
          </h2>
          <p>
            We believe convenience should not mean clutter. OnDogGo is the first all-in-one dog walking tool in the
            Philippine market, designed to replace the collar, leash, poop bag holder, and flashlight you would normally
            carry separately.
          </p>
          <p>
            We built it for pet parents who want fewer things in their hands and more attention on their dog. Every walk
            should feel lighter, simpler, and easier to enjoy, because responsible pet care starts with the small moments
            that make daily life with your dog better.
          </p>
          <dl className="mission__stats">
            {STATS.map((s) => (
              <div key={s.note}>
                <dt>
                  {s.value}
                  {s.unit && <span> {s.unit}</span>}
                </dt>
                <dd>{s.note}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="story" aria-label="Our story so far">
        <ol className="story__list">
          {STORY.map((s, i) => (
            <li key={s.title} className={`story__beat ${s.photo ? "story__beat--photo" : ""} ${i % 2 ? "story__beat--flip" : ""}`}>
              <div className="story__text">
                <p className="story__when">{s.when}</p>
                <h2 className="story__title">{s.title}</h2>
                <p className="story__body">{s.body}</p>
              </div>
              {s.photo && (
                <div className="story__photo" style={{ aspectRatio: `${s.photo.w} / ${s.photo.h}` }}>
                  <Image src={s.photo.src} alt={s.photo.alt} fill sizes="(min-width: 900px) 38vw, 90vw" className="cover" />
                </div>
              )}
            </li>
          ))}
        </ol>
        <div className="story__cta">
          <p className="label">Join the walk that started it all</p>
          <p className="story__cta-line">Be OnDogGo Everyday.</p>
          <Link href="/leash" className="btn btn--primary">
            Shop the leash
          </Link>
        </div>
      </section>

      <section className="contact" id="contact" aria-labelledby="contact-title">
        <div className="contact__intro">
          <p className="label">Say hello</p>
          <h2 id="contact-title" className="h-section">
            We&apos;d love to hear from you.
          </h2>
          <p>Questions about the leash, your order, or just want to share a photo of your dog? Reach out. We read everything.</p>
          <div className="contact__group">
            <h3>Follow the walk</h3>
            <p>See our dogs, our walks, and our community on social.</p>
            <SocialList variant="cards" />
          </div>
          <div className="contact__group">
            <h3>Based in</h3>
            <p>
              Metro Manila, Philippines <PhFlag />
              <br />
              Shipping nationwide.
            </p>
          </div>
        </div>
        <ContactForm />
      </section>
    </>
  );
}
