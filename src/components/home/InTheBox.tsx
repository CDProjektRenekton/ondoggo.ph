import Image from "next/image";

const CONTENTS = [
  { name: "the all-in-one leash", note: "in the colourway you picked" },
  { name: "a roll of waste bags", note: "refillable, it lives inside the grip" },
  { name: "the user manual", note: "every feature, drawn step by step" },
];

export function InTheBox() {
  return (
    <section className="box-section" aria-labelledby="box-title">
      <div className="box-section__photo">
        <Image
          src="/images/box-top.jpg"
          alt="The red OnDogGo mailer box, lid closed, logo printed in white"
          fill
          sizes="(min-width: 900px) 50vw, 100vw"
          className="cover"
        />
      </div>
      <div className="box-section__copy">
        <h2 id="box-title" className="h-section">
          it comes
          <br />
          in the red box.
        </h2>
        <ul className="box-list">
          {CONTENTS.map((c) => (
            <li key={c.name}>
              <span className="box-list__name">{c.name}</span>
              <span className="box-list__note">{c.note}</span>
            </li>
          ))}
        </ul>
        <p className="box-section__fine">
          The box is 10 × 7 × 4 inches, printed inside and out. The flashlight runs on two AAA batteries.
        </p>
      </div>
    </section>
  );
}
