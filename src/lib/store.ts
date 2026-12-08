"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { PRODUCT, type FlavorId } from "./catalog";

export type CartLine = { flavor: FlavorId; qty: number };

type CartState = {
  lines: CartLine[];
  add: (flavor: FlavorId, qty?: number) => void;
  setQty: (flavor: FlavorId, qty: number) => void;
  remove: (flavor: FlavorId) => void;
  clear: () => void;
};

const clampQty = (n: number) =>
  Math.max(1, Math.min(PRODUCT.maxPerOrder, Math.round(n)));

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (flavor, qty = 1) =>
        set((s) => {
          const existing = s.lines.find((l) => l.flavor === flavor);
          if (existing) {
            return {
              lines: s.lines.map((l) =>
                l.flavor === flavor ? { ...l, qty: clampQty(l.qty + qty) } : l,
              ),
            };
          }
          return { lines: [...s.lines, { flavor, qty: clampQty(qty) }] };
        }),
      setQty: (flavor, qty) =>
        set((s) => ({
          lines: s.lines.map((l) =>
            l.flavor === flavor ? { ...l, qty: clampQty(qty) } : l,
          ),
        })),
      remove: (flavor) =>
        set((s) => ({ lines: s.lines.filter((l) => l.flavor !== flavor) })),
      clear: () => set({ lines: [] }),
    }),
    {
      name: "ondoggo-cart",
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);

export const cartCount = (lines: CartLine[]) =>
  lines.reduce((n, l) => n + l.qty, 0);

export const cartSubtotal = (lines: CartLine[]) =>
  lines.reduce((n, l) => n + l.qty * PRODUCT.price, 0);

/** The colourway the visitor is looking at, shared by every 3D view. */
type FlavorState = { flavor: FlavorId; setFlavor: (f: FlavorId) => void };
export const useFlavor = create<FlavorState>()((set) => ({
  flavor: "blueberry-cream",
  setFlavor: (flavor) => set({ flavor }),
}));

/** The packing overlay: plays when something is added to the cart or ordered. */
export type PackingRequest =
  | { kind: "cart"; flavor: FlavorId; qty: number }
  | { kind: "order"; flavor: FlavorId; orderId: string; onDone: () => void };

type PackingState = {
  request: PackingRequest | null;
  play: (r: PackingRequest) => void;
  done: () => void;
  /** Bumped when a box lands in the cart, so the header can react. */
  landed: number;
  land: () => void;
};

export const usePacking = create<PackingState>()((set) => ({
  request: null,
  play: (request) => set({ request }),
  done: () => set({ request: null }),
  landed: 0,
  land: () => set((s) => ({ landed: s.landed + 1 })),
}));
