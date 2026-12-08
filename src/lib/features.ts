// Feature copy, taken from the ondoggo brochure, packaging and user manual.

export type Feature = {
  id: string;
  title: string;
  /** One-line summary used on the home tour. */
  line: string;
  /** Longer copy for the product page. */
  body: string;
  /** Steps from the user manual. */
  steps: string[];
  photo?: { src: string; alt: string };
};

export const TOUR: Feature[] = [
  {
    id: "retractable-leash",
    title: "retractable leash",
    line: "A smooth 5-meter cord with a one-hand lock. Let go of the slack and it winds itself back in.",
    body:
      "The cord lives inside the drum and pays out from the front of the handle, up to five meters. Clip the steel hook to your dog's collar or harness, give them room to sniff, and use the lock button to hold the length you want.",
    steps: [
      "Clip the steel leash hook to your dog's collar or harness.",
      "Pull the leash outward to extend it, up to five meters.",
      "Use the leash lock button to set the length you need.",
    ],
    photo: { src: "/images/leash-pull.jpg", alt: "A hand pulling the cord out of a Strawberry Milk ondoggo leash" },
  },
  {
    id: "led-flashlight",
    title: "LED flashlight",
    line: "Three LEDs in the nose of the handle light the path on early-morning and late-night walks.",
    body:
      "A small black slide switch on the back of the handle turns the light on and off, so your thumb finds it without looking. Two AAA batteries sit under a cover on top of the handle.",
    steps: [
      "Find the slide switch on the back of the handle.",
      "Slide it up to turn the light on, down to turn it off.",
      "To change batteries, pull the tab on the cover at the top of the handle.",
      "Insert two AAA batteries, then replace the cover.",
    ],
    photo: { src: "/images/flashlight-on.jpg", alt: "The ondoggo flashlight switched on, seen from the front" },
  },
  {
    id: "foldable-bowl",
    title: "foldable bowl",
    line: "The logo lid twists off and flicks open into a bowl for water or food. It folds flat and twists back on.",
    body:
      "The bowl is the cap on the logo side of the drum. Twist it off, flick it down and the silicone walls drop open. Set it on the ground, pour, and when your dog is done, dry it, fold it flat and twist it back on.",
    steps: [
      "Hold the bowl with the logo facing you and the leash pointing right.",
      "Turn it counterclockwise to detach it.",
      "Give it a quick downward flick to unfold, then set it on a flat surface.",
      "To reattach, line up the arrows and turn it clockwise until it is firm.",
    ],
    photo: { src: "/images/bowl-in-use.jpg", alt: "A poodle drinking from the unfolded ondoggo bowl" },
  },
  {
    id: "kibble-storage",
    title: "kibble storage",
    line: "On the other side of the drum, a compartment with an easy-open flip lid carries a portion of kibble.",
    body:
      "Treats stay close and easy to reach. The compartment twists off for refilling and cleaning, and it is made for dry food and treats only.",
    steps: [
      "Turn the leash over to the side opposite the bowl.",
      "Flip open the lid to hand out a treat.",
      "To refill, turn the compartment clockwise to detach it, fill it with dry food or treats, and turn it counterclockwise to reattach.",
    ],
    photo: { src: "/images/poodle-box-blueberry.jpg", alt: "A poodle beside a Blueberry Cream ondoggo leash with kibble in its storage compartment" },
  },
  {
    id: "waste-bag-dispenser",
    title: "waste bag dispenser",
    line: "A refillable roll lives in the bottom of the grip. Pull out a bag when you need one. A roll comes in the box.",
    body:
      "No separate pouch clipped to the leash. The roll sits inside the grip and feeds out of a hole in the bottom cover, ready to pull.",
    steps: [
      "Twist the bottom cover of the handle to remove it.",
      "Take the tape off the roll and pull out the end of the first bag.",
      "Thread it through the hole in the cover.",
      "Reattach the cover. The bag now hangs ready under the grip.",
    ],
    photo: { src: "/images/model-strawberry-hand.jpg", alt: "A hand holding a Strawberry Milk ondoggo leash with a waste bag hanging from the grip" },
  },
];

export const EXTRAS: Feature[] = [
  {
    id: "lock-button",
    title: "leash lock button",
    line: "Two locks under one thumb.",
    body:
      "The lock button sits at the top of the back of the handle, above the flashlight switch. Push it forward and hold for a temporary lock. Push forward and pull it down for a full lock that stays put.",
    steps: [
      "Push the button forward and hold it: temporary lock.",
      "Push forward, then pull it down until it clicks in at the bottom: full lock.",
      "Push forward and up to unlock.",
    ],
  },
  {
    id: "ergonomic-handle",
    title: "ergonomic handle",
    line: "A comfortable, secure grip.",
    body:
      "Everything is built around one pistol grip, so a single hand holds the leash, the light and the lock while the other is free for the bowl, the treats or the bag.",
    steps: [],
  },
];
