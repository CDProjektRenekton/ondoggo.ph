import Image from "next/image";
import Link from "next/link";

const NOTES = [
  {
    src: "/images/two-poodles.jpg",
    alt: "Two curly poodles meeting nose to nose, held by their owners",
    w: 1400,
    h: 933,
    caption: "love at first woof!",
    place: "",
  },
  {
    src: "/images/prototype-fest.jpg",
    alt: "The OnDogGo booth under a blue tent at Prototype Fest, with a banner and leashes on the table",
    w: 1600,
    h: 2400,
    caption: "first look.",
    place: "Prototype Fest, Ateneo de Manila",
  },
  {
    src: "/images/uptc-table.jpg",
    alt: "Both OnDogGo colourways on a table next to a ₱1,499 price card and a scan-to-pay sign",
    w: 1600,
    h: 1067,
    caption: "until we meet again",
    place: "UPTC Business Expo, booth #28",
  },
  {
    src: "/images/walk-steps.jpg",
    alt: "A poodle in a gingham dress walking down steps on a Strawberry Milk OnDogGo leash",
    w: 1400,
    h: 2100,
    caption: "thank woo, pawrents!",
    place: "",
  },
];

export function FieldNotes() {
  return (
    <section className="notes" aria-labelledby="notes-title">
      <div className="notes__head">
        <h2 id="notes-title" className="h-section">
          out on the walk.
        </h2>
        <p>
          OnDogGo started as a student project on Katipunan and has been meeting dogs and their pawrents at fairs and expos
          ever since.{" "}
          <Link href="/about" className="link-arrow">
            Read our story
          </Link>
        </p>
      </div>
      <ul className="notes__grid">
        {NOTES.map((n, i) => (
          <li key={n.src} className={`note note--${i + 1}`}>
            <figure>
              <div className="note__frame" style={{ aspectRatio: `${n.w} / ${n.h}` }}>
                <Image src={n.src} alt={n.alt} fill sizes="(min-width: 900px) 40vw, 90vw" className="cover" />
              </div>
              <figcaption>
                <span className="note__caption">{n.caption}</span>
                {n.place && <span className="note__place">{n.place}</span>}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
