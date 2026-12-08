// Feature copy. Names and one-line descriptions match the first OnDogGo site;
// the steps come from the user manual in the box.

export type Feature = {
  id: string;
  title: string;
  /** The feature in a sentence or two: the home tour and the product page. */
  line: string;
  /** More detail, where the one line is not enough. */
  body?: string;
  /** Steps from the user manual. */
  steps: string[];
  photo?: { src: string; alt: string };
};

export const TOUR: Feature[] = [
  {
    id: "retractable-leash",
    title: "retractable leash",
    line: "Smooth 5-meter retractable cord with one-hand brake. Let your dog roam, then reel them close in a heartbeat.",
    steps: [
      "Clip the steel leash hook to your dog's collar or harness.",
      "Pull the leash outward to extend it, up to five meters.",
      "Use the leash lock button to set the length you need.",
    ],
    photo: { src: "/images/leash-pull.jpg", alt: "A hand pulling the cord out of a Strawberry Milk OnDogGo leash" },
  },
  {
    id: "led-flashlight",
    title: "LED flashlight",
    line: "A bright LED light lights the path for early-morning and late-night walks, so you and your dog stay safe.",
    steps: [
      "Find the slide switch on the back of the handle.",
      "Slide it up to turn the light on, down to turn it off.",
      "To change batteries, pull the tab on the cover at the top of the handle.",
      "Insert two AAA batteries, then replace the cover.",
    ],
    photo: { src: "/images/flashlight-on.jpg", alt: "The OnDogGo flashlight switched on, seen from the front" },
  },
  {
    id: "foldable-bowl",
    title: "detachable foldable bowl",
    line: "A detachable foldable bowl unfolds for water or kibble on the go, then tucks neatly back into the handle.",
    steps: [
      "Hold the bowl with the logo facing you and the leash pointing right.",
      "Turn it counterclockwise to detach it.",
      "Give it a quick downward flick to unfold, then set it on a flat surface.",
      "To reattach, line up the arrows and turn it clockwise until it is firm.",
    ],
    photo: { src: "/images/bowl-in-use.jpg", alt: "A poodle drinking from the unfolded OnDogGo bowl" },
  },
  {
    id: "kibble-storage",
    title: "food storage",
    line: "A sealed compartment in the base holds a portion of kibble or treats, perfect for long walks and quick trips.",
    steps: [
      "Turn the leash over to the side opposite the bowl.",
      "Flip open the lid to hand out a treat.",
      "To refill, turn the compartment clockwise to detach it, fill it with dry food or treats, and turn it counterclockwise to reattach.",
    ],
    photo: { src: "/images/poodle-box-blueberry.jpg", alt: "A poodle beside a Blueberry Cream OnDogGo leash with kibble in its storage compartment" },
  },
  {
    id: "waste-bag-dispenser",
    title: "poop bag dispenser",
    line: "A built-in roll holder means you'll never be caught bag-less on the sidewalk again. Refill in seconds.",
    steps: [
      "Twist the bottom cover of the handle to remove it.",
      "Take the tape off the roll and pull out the end of the first bag.",
      "Thread it through the hole in the cover.",
      "Reattach the cover. The bag now hangs ready under the grip.",
    ],
    photo: { src: "/images/model-strawberry-hand.jpg", alt: "A hand holding a Strawberry Milk OnDogGo leash with a poop bag hanging from the grip" },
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
