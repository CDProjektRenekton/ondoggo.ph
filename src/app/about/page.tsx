import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ContactForm } from "@/components/about/ContactForm";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description:
    "ondoggo started with one question: how many things can a leash do? From Prototype Fest at the Ateneo to booth #28 at the UPTC Business Expo, this is the story so far.",
  alternates: { canonical: "/about" },
};

const STORY = [
  {
    when: "The question",
    title: "how many things can a leash do?",
    body: "A walk usually means a leash in one hand and a pouch, a bottle, a phone light and a bag of treats somewhere else. We wanted all of it in the hand that already holds the leash.",
  },
  {
    when: "April 2026",
    title: "Prototype Fest, Ateneo de Manila",
    body: "The ondoggo prototype went on a table under a blue tent at Prototype Fest at the Ateneo de Manila University. People clicked the lock, flicked open the bowl and told us what they would change.",
    photo: { src: "/images/prototype-fest-table.jpg", alt: "Visitors talking with the ondoggo team at the Prototype Fest booth", w: 1400, h: 933 },
  },
  {
    when: "Pre-orders",
    title: "two flavors, one red box",
    body: "We settled on Blueberry Cream and Strawberry Milk, designed the red mailer box with every feature printed inside the lid, and opened pre-orders.",
    photo: { src: "/images/poodle-on-box.jpg", alt: "A brown poodle sitting on top of a red ondoggo box", w: 1400, h: 2100 },
  },
  {
    when: "November 14–15, 2026",
    title: "booth #28, UPTC Business Expo",
    body: "Our first expo, at the UP Town Center Amphitheatre on Katipunan. Two days of pawrents, poodles, photo-booth prints and a lot of leashes leaving in red boxes.",
    photo: { src: "/images/uptc-booth.jpg", alt: "The ondoggo booth at the UPTC Business Expo with a standee and both colourways on display", w: 1400, h: 2100 },
  },
  {
    when: "Now",
    title: "ondoggo.ph",
    body: "Order online, pay by GCash or BDO, and we pack every leash in the red box, the same way we did at the booth.",
  },
];

export default function AboutPage() {
  return (
    <>
      <section className="about-hero" aria-labelledby="about-title">
        <div className="about-hero__copy">
          <h1 id="about-title" className="h-page">
            a five-stop leash, from Katipunan.
          </h1>
          <p className="about-hero__lede">
            ondoggo is a small team of students and dog people from Quezon City. We make one thing: a leash that carries
            everything a walk needs, so your other hand is free for the dog.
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
      </section>

      <section className="contact" id="contact" aria-labelledby="contact-title">
        <div className="contact__intro">
          <h2 id="contact-title" className="h-section">
            say hi.
          </h2>
          <p>Questions about the leash, an order, or a booth you would like us at? Send us a note.</p>
          <ul className="contact__ways">
            <li>
              <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            </li>
            <li>
              <a href={SITE.social.instagram.url} target="_blank" rel="noreferrer">
                Instagram {SITE.social.instagram.handle}
              </a>
            </li>
            <li>
              <a href={SITE.social.tiktok.url} target="_blank" rel="noreferrer">
                TikTok {SITE.social.tiktok.handle}
              </a>
            </li>
          </ul>
          <p className="contact__shop">
            Ready for one? <Link href="/leash" className="link-arrow">See the leash</Link>
          </p>
        </div>
        <ContactForm />
      </section>
    </>
  );
}
