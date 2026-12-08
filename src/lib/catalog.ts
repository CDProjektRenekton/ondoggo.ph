// Single source of truth for what the store sells.
// Prices are in Philippine pesos. The server recomputes every total from this
// file, so the browser can never change what an order costs.

export type FlavorId = "blueberry-cream" | "strawberry-milk";

export type Flavor = {
  id: FlavorId;
  name: string;
  /** How the brand describes the colourway. */
  colorway: string;
  /** Photo of the real product in this colourway. */
  image: string;
  /** Swatch colours for the UI: [body, drum]. */
  swatch: [string, string];
};

export const PRODUCT = {
  id: "ondoggo-all-in-one-leash",
  name: "OnDogGo All-In-One Leash",
  shortName: "OnDogGo leash",
  price: 1499,
  currency: "PHP",
  // schema.org availability for search results. Change to PreOrder or
  // OutOfStock when stock changes.
  availability: "https://schema.org/InStock",
  maxPerOrder: 10,
} as const;

export const FLAVORS: Flavor[] = [
  {
    id: "blueberry-cream",
    name: "Blueberry Cream",
    colorway: "Navy blue × beige",
    image: "/images/model-blueberry.jpg",
    swatch: ["#1f2b52", "#e8d2a6"],
  },
  {
    id: "strawberry-milk",
    name: "Strawberry Milk",
    colorway: "Red × baby pink",
    image: "/images/model-strawberry-hand.jpg",
    swatch: ["#d3262b", "#f3b3bd"],
  },
];

export const flavorById = (id: string): Flavor | undefined =>
  FLAVORS.find((f) => f.id === id);

export const isFlavorId = (id: string): id is FlavorId =>
  FLAVORS.some((f) => f.id === id);
