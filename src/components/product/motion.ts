import gsap from "gsap";
import { pose, restChannels, type Pose } from "@/components/three/leash-state";
import type { ProductRefs } from "./ProductScene";

export type ChapterId =
  | "overview"
  | "retractable-leash"
  | "lock-button"
  | "led-flashlight"
  | "foldable-bowl"
  | "kibble-storage"
  | "waste-bag-dispenser"
  | "ergonomic-handle";

const FRAME: Record<ChapterId, Pose> = {
  overview: pose({ x: 0.8, y: 0.1, rx: 0.08, ry: -0.5, rz: 0.02, s: 0.95 }),
  "retractable-leash": pose({ x: -0.6, y: 0.7, rx: 0.04, ry: -0.08, s: 0.66 }),
  "lock-button": pose({ x: 2.6, y: -1.3, rx: 0.08, ry: -0.15, s: 1.3 }),
  "led-flashlight": pose({ x: -0.5, y: 0.25, rx: 0.05, ry: -0.85, rz: 0.05, s: 0.95 }),
  "foldable-bowl": pose({ x: 0.9, y: 1.1, rx: 0.1, ry: -0.3, s: 0.78 }),
  "kibble-storage": pose({ x: 0.2, y: 0.3, rx: 0.14, ry: Math.PI - 0.55, s: 0.95 }),
  "waste-bag-dispenser": pose({ x: 0.9, y: 0.9, rx: 0.34, ry: -0.45, rz: 0.05, s: 1.0 }),
  "ergonomic-handle": pose({ x: 0.8, y: 0.1, rx: 0.08, ry: -0.5, s: 1.0 }),
};

/**
 * Builds the timeline for one chapter: settle every part back to rest while
 * the camera moves to the chapter's framing, then perform the feature and
 * hold its payoff on screen.
 */
export function chapterTimeline(id: ChapterId, refs: ProductRefs, viewer: HTMLElement | null) {
  const ch = refs.channels;
  const tl = gsap.timeline();
  const night = id === "led-flashlight" ? 1 : 0;

  // take the short way round after a full turn
  const d = refs.pose.ry - FRAME[id].ry;
  refs.pose.ry = FRAME[id].ry + (d - Math.round(d / (Math.PI * 2)) * Math.PI * 2);

  // reset
  tl.to(ch, { ...restChannels(), duration: 0.6, ease: "power2.inOut" }, 0);
  tl.to(refs.spin, { ry: 0, rx: 0, duration: 0.01 }, 0);
  tl.to(refs.pose, { ...FRAME[id], duration: 1.1, ease: "power3.inOut" }, 0.1);
  if (id !== "led-flashlight") {
    tl.to(refs.world, { night: 0, duration: 0.6 }, 0);
    if (viewer) tl.to(viewer, { "--night": 0, "--light": 0, duration: 0.6 }, 0);
  }

  switch (id) {
    case "retractable-leash":
      tl.to(ch, { cord: 0.55, duration: 1.6, ease: "power2.out" }, 1.0);
      tl.to(ch, { lock: 0.5, duration: 0.35 }, 2.8);
      tl.to(ch, { lock: 0, duration: 0.3 }, 4.2);
      tl.to(ch, { cord: 0.15, duration: 1.0, ease: "power2.in" }, 4.4);
      tl.to(ch, { cord: 0.55, duration: 1.4, ease: "power2.out" }, 5.8);
      break;
    case "lock-button":
      tl.to(ch, { lock: 0.5, duration: 0.5, ease: "power2.out" }, 1.2);
      tl.to(ch, { lock: 1, duration: 0.6, ease: "power2.inOut" }, 2.4);
      tl.to(ch, { lock: 0, duration: 0.7, ease: "power2.inOut" }, 4.0);
      tl.to(ch, { lock: 0.5, duration: 0.5, ease: "power2.out" }, 5.2);
      break;
    case "led-flashlight":
      tl.to(refs.world, { night: night, duration: 0.8, ease: "power3.in" }, 0.6);
      if (viewer) tl.to(viewer, { "--night": 1, duration: 0.8, ease: "power3.in" }, 0.6);
      tl.to(ch, { light: 1, duration: 0.9, ease: "power2.out" }, 1.4);
      if (viewer) tl.to(viewer, { "--light": 1, duration: 0.9, ease: "power2.out" }, 1.4);
      break;
    case "foldable-bowl":
      tl.to(ch, { bowlTwist: 1, duration: 0.9, ease: "power2.inOut" }, 1.0);
      tl.to(ch, { bowlOut: 1, duration: 0.9, ease: "power2.inOut" }, 1.8);
      tl.to(ch, { bowlFlip: 1, duration: 1.0, ease: "power2.inOut" }, 2.6);
      tl.to(ch, { bowlUnfold: 1, duration: 0.8, ease: "back.out(1.6)" }, 3.5);
      break;
    case "kibble-storage":
      tl.to(ch, { kibbleLid: 1, duration: 0.9, ease: "power2.out" }, 1.1);
      tl.to(ch, { kibbleSpill: 1, duration: 1.4, ease: "none" }, 1.7);
      break;
    case "waste-bag-dispenser":
      tl.to(ch, { capTwist: 1, duration: 0.6, ease: "power2.inOut" }, 1.0);
      tl.to(ch, { capTwist: 0, duration: 0.5, ease: "power2.inOut" }, 1.7);
      tl.to(ch, { bag: 1, duration: 1.8, ease: "power1.inOut" }, 2.1);
      break;
    case "ergonomic-handle":
      tl.to(refs.pose, { ry: FRAME[id].ry + Math.PI * 2, duration: 5, ease: "power2.inOut" }, 1.2);
      break;
    case "overview":
      break;
  }
  return tl;
}
