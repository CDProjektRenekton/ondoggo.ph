"use client";

import Image from "next/image";
import { AddToCartButton, FlavorPicker } from "@/components/site/AddToCart";
import { FLAVORS } from "@/lib/catalog";
import { useFlavor } from "@/lib/store";

const SHOTS: Record<string, { src: string; alt: string; line: string }> = {
  "blueberry-cream": {
    src: "/images/model-blueberry.jpg",
    alt: "The Blueberry Cream ondoggo leash from the side: navy handle, beige drum",
    line: "Navy blue handle, beige bowl and drum. Quiet enough for every outfit.",
  },
  "strawberry-milk": {
    src: "/images/model-strawberry.jpg",
    alt: "The Strawberry Milk ondoggo leash from the side: red handle, baby pink drum",
    line: "Bright red handle, baby pink bowl and drum. Easy to spot from across the park.",
  },
};

export function Flavors() {
  const flavor = useFlavor((s) => s.flavor);
  const current = FLAVORS.find((f) => f.id === flavor) ?? FLAVORS[0];
  return (
    <section className="flavors" aria-labelledby="flavors-title" data-flavor={flavor}>
      <div className="flavors__photo">
        {FLAVORS.map((f) => (
          <Image
            key={f.id}
            src={SHOTS[f.id].src}
            alt={SHOTS[f.id].alt}
            fill
            sizes="(min-width: 900px) 55vw, 100vw"
            className="contain"
            data-on={f.id === flavor || undefined}
            aria-hidden={f.id !== flavor}
          />
        ))}
      </div>
      <div className="flavors__copy">
        <h2 id="flavors-title" className="h-section">
          two flavors.
        </h2>
        <p className="flavors__name" aria-live="polite">
          {current.name}
        </p>
        <p className="flavors__line">{SHOTS[current.id].line}</p>
        <FlavorPicker size="lg" />
        <AddToCartButton />
      </div>
    </section>
  );
}
