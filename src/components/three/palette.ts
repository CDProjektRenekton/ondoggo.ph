import * as THREE from "three";
import type { FlavorId } from "@/lib/catalog";

// Colours sampled from the studio and phone photos of each colourway.
export type Palette = {
  /** Moulded body shell. */
  body: string;
  bodyRough: number;
  bodyCoat: number;
  /** Rubber pad on the top bar. */
  pad: string;
  /** Thumb lock and bag-dispenser cap. */
  lock: string;
  /** Small black-ish parts: cord exit, LED switch, bezel. */
  trim: string;
  /** Bowl lid. */
  lid: string;
  logo: string;
  /** Collapsible bowl wall. */
  silicone: string;
  /** Tint of the clear lamp housing, seen at its thick edges. */
  lens: string;
  /** Frosted kibble cup. */
  cup: string;
  hook: string;
  hookRough: number;
};

export const PALETTES: Record<FlavorId, Palette> = {
  "blueberry-cream": {
    body: "#22305c",
    bodyRough: 0.46,
    bodyCoat: 0.35,
    pad: "#1a2448",
    lock: "#1d2a52",
    trim: "#11162a",
    lid: "#f0dcb6",
    logo: "#8d1f2d",
    silicone: "#2a3a6c",
    lens: "#e6eef4",
    cup: "#f1f3f5",
    hook: "#d6d9de",
    hookRough: 0.16,
  },
  "strawberry-milk": {
    body: "#cc1f27",
    bodyRough: 0.36,
    bodyCoat: 0.7,
    pad: "#1b1b1d",
    lock: "#18181a",
    trim: "#121213",
    lid: "#f6b4b6",
    logo: "#9b1c2c",
    silicone: "#e0262c",
    lens: "#ffc27a",
    cup: "#fff0f2",
    hook: "#3b3b40",
    hookRough: 0.32,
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
