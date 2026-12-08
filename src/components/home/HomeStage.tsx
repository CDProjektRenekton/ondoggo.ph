"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { cam, pose, restChannels, type Pose } from "@/components/three/leash-state";
import { AddToCartButton, FlavorPicker } from "@/components/site/AddToCart";
import { TOUR } from "@/lib/features";
import { PRODUCT } from "@/lib/catalog";
import { formatPeso } from "@/lib/format";
import type { StageRefs } from "./StageScene";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const StageScene = dynamic(() => import("./StageScene"), { ssr: false });

// Where each stop sits on the 0–100 timeline, and the moment its action is
// complete (used by the stop buttons to jump straight to the payoff).
const STOPS = [
  { from: 13, to: 28.5, payoff: 24 },
  { from: 28.5, to: 44, payoff: 37 },
  { from: 44, to: 59.5, payoff: 56 },
  { from: 59.5, to: 75, payoff: 70 },
  { from: 75, to: 90.5, payoff: 86 },
];

type PoseSet = Record<"hero" | "s1" | "s2" | "s3" | "s4" | "s5" | "outro", Pose>;

const WIDE: PoseSet = {
  hero: pose({ x: 4.1, y: -1.05, rx: 0.06, ry: -0.5, rz: 0.03, s: 0.86 }),
  s1: pose({ x: -2.9, y: 0.75, rx: 0.04, ry: -0.1, s: 0.86 }),
  s2: pose({ x: -3.1, y: 0.3, rx: 0.05, ry: -0.85, rz: 0.05, s: 1.02 }),
  s3: pose({ x: 3.2, y: 0.85, rx: 0.1, ry: -0.3, s: 0.9 }),
  s4: pose({ x: 2.9, y: 0.4, rx: 0.12, ry: Math.PI - 0.55, s: 0.98 }),
  s5: pose({ x: -1.6, y: 0.85, rx: 0.34, ry: -0.45, rz: 0.05, s: 1.0 }),
  outro: pose({ x: 0.9, y: 1.25, rx: 0.06, ry: -0.42 + Math.PI * 2, s: 0.74 }), // above the closing copy
};

const TALL: PoseSet = {
  hero: pose({ x: 0.5, y: -0.4, rx: 0.06, ry: -0.5, s: 0.68 }), // under the headline
  s1: pose({ x: -1.0, y: 2.3, ry: -0.1, s: 0.6 }),
  s2: pose({ x: -0.7, y: 2.2, ry: -0.85, rz: 0.05, s: 0.66 }),
  s3: pose({ x: 0.5, y: 2.6, rx: 0.1, ry: -0.3, s: 0.62 }),
  s4: pose({ x: -0.2, y: 2.4, rx: 0.12, ry: Math.PI - 0.55, s: 0.66 }),
  s5: pose({ x: 0.1, y: 2.3, rx: 0.34, ry: -0.45, s: 0.68 }),
  outro: pose({ x: 0.3, y: 1.6, ry: -0.5 + Math.PI * 2, s: 0.7 }),
};

export function HomeStage() {
  const wrap = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const [active, setActive] = useState(-1);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);

  const refs = useMemo<StageRefs>(
    () => ({
      channels: restChannels(),
      pose: pose(WIDE.hero),
      offset: pose({ y: -1.6, ry: -1.0, rx: 0.25, s: 0.86 }),
      camera: cam({ x: 0, y: 0.4, z: 22, tx: 0, ty: 0, tz: 0, fov: 24 }),
      world: { night: 0 },
      tilt: { amount: 1 },
    }),
    [],
  );

  // only render the canvas while the stage is on screen
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // opening shot: the leash settles into its pose once the scene is ready
  useEffect(() => {
    if (!ready) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const to = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 };
    if (reduce) Object.assign(refs.offset, to);
    else gsap.to(refs.offset, { ...to, duration: 1.2, ease: "expo.out" });
  }, [ready, refs]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        {
          wide: "(min-aspect-ratio: 4/5)",
          tall: "(max-aspect-ratio: 4/5)",
          reduce: "(prefers-reduced-motion: reduce)",
        },
        (ctx) => {
          const { wide, reduce } = ctx.conditions as { wide: boolean; reduce: boolean };
          const P = wide ? WIDE : TALL;
          const el = wrap.current!;
          const ch = refs.channels;
          Object.assign(refs.pose, P.hero);
          Object.assign(ch, restChannels());
          refs.world.night = 0;
          refs.tilt.amount = 1;

          const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
          const stopIn = (i: number, at: number) => {
            tl.fromTo(`[data-stop="${i}"]`, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.2 }, at);
            // the wipe leaves room round the box for descenders and overhangs
            tl.fromTo(`[data-stop="${i}"] .tour__title`, { clipPath: "inset(-25% 100% -35% -10%)" }, { clipPath: "inset(-25% -10% -35% -10%)", duration: 2.4, ease: "power2.out" }, at);
            tl.fromTo(`[data-stop="${i}"] .tour__num`, { yPercent: 30, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 2, ease: "power2.out" }, at);
          };
          const stopOut = (i: number, at: number) => tl.to(`[data-stop="${i}"]`, { autoAlpha: 0, duration: 1.2 }, at);
          const move = (p: Pose, at: number, d = 5, ease = "power2.inOut") => tl.to(refs.pose, { ...p, duration: d, ease }, at);

          tl.set({}, {}, 100); // fixes the length at 100 units

          // hero hands over to the tour
          tl.to(".stage__head", { yPercent: -30, autoAlpha: 0, duration: 5, ease: "power1.in" }, 4);
          tl.to(".stage__hero-ui", { autoAlpha: 0, y: -24, duration: 3.5 }, 4);
          tl.to(".stage__cue", { autoAlpha: 0, duration: 2 }, 1);
          tl.to(refs.tilt, { amount: 0, duration: 4 }, 5);
          tl.fromTo(".tour-rail", { autoAlpha: 0 }, { autoAlpha: 1, duration: 3 }, 10);

          // 1 — retractable leash
          move(P.s1, 6, 7);
          stopIn(0, 12);
          tl.to(ch, { cord: 1, duration: 8, ease: "power1.inOut" }, 14.5);
          tl.to(ch, { lock: 0.5, duration: 1.5 }, 22.5);
          tl.to(ch, { lock: 0, duration: 1 }, 25.5);
          tl.to(ch, { cord: 0, duration: 2.5, ease: "power2.in" }, 26);
          stopOut(0, 27);

          // 2 — LED flashlight: hard cut to night, the LED is the only light
          move(P.s2, 28, 4);
          tl.to(refs.world, { night: 1, duration: 1.2, ease: "power3.in" }, 29.5);
          tl.to(el, { "--night": 1, duration: 1.2, ease: "power3.in" }, 29.5);
          tl.to(ch, { light: 1, duration: 1.6, ease: "power2.out" }, 31);
          tl.to(el, { "--light": 1, duration: 1.6, ease: "power2.out" }, 31);
          stopIn(1, 31.5);
          tl.to(ch, { light: 0, duration: 1.5 }, 41.5);
          tl.to(el, { "--light": 0, duration: 1.5 }, 41.5);
          tl.to(refs.world, { night: 0, duration: 1.5 }, 42.2);
          tl.to(el, { "--night": 0, duration: 1.5 }, 42.2);
          stopOut(1, 42.5);

          // 3 — foldable bowl
          move(P.s3, 44, 4.5);
          stopIn(2, 45.5);
          tl.to(ch, { bowlTwist: 1, duration: 2.5, ease: "power2.inOut" }, 47.5);
          tl.to(ch, { bowlOut: 1, duration: 2.5, ease: "power2.inOut" }, 49.5);
          tl.to(ch, { bowlFlip: 1, duration: 3, ease: "power2.inOut" }, 51.5);
          tl.to(ch, { bowlUnfold: 1, duration: 2.5, ease: "back.out(1.4)" }, 54);
          tl.to(ch, { bowlUnfold: 0, bowlFlip: 0, bowlOut: 0, bowlTwist: 0, duration: 2.2, ease: "power2.inOut" }, 57.5);
          stopOut(2, 57.8);

          // 4 — kibble storage
          move(P.s4, 59.5, 5);
          stopIn(3, 61.5);
          tl.to(ch, { kibbleLid: 1, duration: 3, ease: "power2.out" }, 64);
          tl.to(ch, { kibbleSpill: 1, duration: 3.5, ease: "none" }, 66.2);
          tl.to(ch, { kibbleLid: 0, duration: 2 }, 72.5);
          tl.set(ch, { kibbleSpill: 0 }, 72.5);
          stopOut(3, 73);

          // 5 — waste bag dispenser
          move(P.s5, 75, 4.5);
          stopIn(4, 77);
          tl.to(ch, { bag: 1, duration: 6, ease: "power1.inOut" }, 79.5);
          tl.to(ch, { bag: 0, duration: 2 }, 88);
          stopOut(4, 89);

          // finale
          move(P.outro, 90.5, 8, "power2.inOut");
          tl.fromTo(".stage__finale", { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 3, ease: "power2.out" }, 93);
          tl.to(".tour-rail", { autoAlpha: 0, duration: 2 }, 91);

          const stopAt = (p: number) => STOPS.findIndex((s) => p >= s.from && p < s.to);
          const st = ScrollTrigger.create({
            trigger: wrap.current,
            start: "top top",
            end: "bottom bottom",
            scrub: reduce ? false : 0.8,
            animation: reduce ? undefined : tl,
            onUpdate: (self) => {
              const p = self.progress * 100;
              setActive(stopAt(p));
              if (reduce) {
                // still cut: jump to the finished state of the current beat
                const i = stopAt(p);
                const target = i >= 0 ? STOPS[i].payoff : p < 13 ? 0 : 99.9;
                tl.progress(target / 100);
              }
            },
          });
          if (reduce) tl.progress(0);
          trigger.current = st;
          return () => {
            st.kill();
            tl.kill();
            trigger.current = null;
          };
        },
      );
      return () => mm.revert();
    },
    { scope: wrap },
  );

  const jumpTo = useCallback((i: number) => {
    const st = trigger.current;
    if (!st) return;
    const y = st.start + (STOPS[i].payoff / 100) * (st.end - st.start);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
  }, []);

  const onReady = useCallback(() => setReady(true), []);

  return (
    <section ref={wrap} className="stage" aria-labelledby="stage-title" data-ready={ready || undefined}>
      <div ref={pin} className="stage__pin">
        <div className="stage__studio" aria-hidden="true" />
        <div className="stage__night" aria-hidden="true" />
        <div className="stage__pool" aria-hidden="true" />

        <div className="stage__head">
          <p className="stage__eyebrow">First in the Philippines</p>
          <h1 id="stage-title" className="stage__title">
            <span>your</span> <span>all-in-one</span> <span>leash.</span>
          </h1>
        </div>

        <div className="stage__canvas">
          <StageScene refs={refs} active={visible} onReady={onReady} eventSource={pin} />
        </div>

        <div className="stage__hero-ui">
          <p className="stage__lede">
            Five items in your bag. One in your hand. One OnDogGo leash, everything built in, for {formatPeso(PRODUCT.price)}{" "}
            flat.
          </p>
          <div className="stage__buy">
            <FlavorPicker />
            <div className="stage__buy-row">
              <AddToCartButton />
              <Link className="link-quiet" href="/about">
                Our story
              </Link>
            </div>
          </div>
        </div>

        <p className="stage__cue" aria-hidden="true">
          Scroll for the five-stop tour
        </p>

        <ol className="tour" aria-label="The five-stop leash tour">
          {TOUR.map((f, i) => (
            <li key={f.id} className={`tour__stop tour__stop--${i === 2 || i === 3 ? "left" : "right"}`} data-stop={i}>
              <span className="tour__num" aria-hidden="true">
                {i + 1}
              </span>
              <h2 className="tour__title">{f.title}</h2>
              <p className="tour__line">{f.line}</p>
              {i === 0 && <p className="tour__measure" aria-hidden="true">up to 5 m</p>}
            </li>
          ))}
        </ol>

        <nav className="tour-rail" aria-label="Jump to a tour stop">
          {TOUR.map((f, i) => (
            <button key={f.id} type="button" aria-current={active === i ? "step" : undefined} onClick={() => jumpTo(i)}>
              <span className="tour-rail__dot" aria-hidden="true" />
              <span className="tour-rail__label">{f.title}</span>
            </button>
          ))}
        </nav>

        <div className="stage__finale">
          <p className="stage__finale-title">ready for your next walk?</p>
          <dl className="stage__math">
            <div>
              <dt>Buying the 5 items separately</dt>
              <dd>~₱3,500</dd>
            </div>
            <div className="stage__math-ours">
              <dt>One OnDogGo leash</dt>
              <dd>{formatPeso(PRODUCT.price)}</dd>
            </div>
          </dl>
          <p className="stage__save">Save over ₱2,000.</p>
          <div className="stage__finale-row">
            <AddToCartButton label="Add to cart" />
            <Link className="link-quiet" href="/leash">
              Shop the leash
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
