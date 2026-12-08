import * as THREE from "three";
import type { FlavorId } from "@/lib/catalog";

// Colours sampled from the studio photos of each colourway.
export type Palette = {
  body: string;
  bodyRough: number;
  bodyCoat: number;
  lid: string;
  logo: string;
  trim: string;
  cap: string;
  lens: string;
  cup: string;
  hook: string;
  hookRough: number;
};

export const PALETTES: Record<FlavorId, Palette> = {
  "blueberry-cream": {
    body: "#22305c",
    bodyRough: 0.52,
    bodyCoat: 0.25,
    lid: "#f2e4c6",
    logo: "#8d1f2d",
    trim: "#141c38",
    cap: "#f2e4c6",
    lens: "#dfe8ee",
    cup: "#eef0f2",
    hook: "#d4d7dc",
    hookRough: 0.2,
  },
  "strawberry-milk": {
    body: "#d0222a",
    bodyRough: 0.32,
    bodyCoat: 0.75,
    lid: "#f5b8c1",
    logo: "#c42a3e",
    trim: "#151515",
    cap: "#151515",
    lens: "#ffb36e",
    cup: "#ffdfe4",
    hook: "#2b2b30",
    hookRough: 0.35,
  },
};

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();

/** Blend two hex colours into `out` (linear space, as materials expect). */
export function mixColor(out: THREE.Color, a: string, b: string, t: number) {
  tmpA.set(a);
  tmpB.set(b);
  return out.lerpColors(tmpA, tmpB, t);
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
