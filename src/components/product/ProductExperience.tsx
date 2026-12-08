"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cam, pose, restChannels } from "@/components/three/leash-state";
import { AddToCartButton, FlavorPicker, QtyStepper } from "@/components/site/AddToCart";
import { EXTRAS, TOUR, type Feature } from "@/lib/features";
import { PRODUCT } from "@/lib/catalog";
import { formatPeso } from "@/lib/format";
import { chapterTimeline, type ChapterId } from "./motion";
import type { ProductRefs } from "./ProductScene";

const ProductScene = dynamic(() => import("./ProductScene"), { ssr: false });

const byId = (id: string) => [...TOUR, ...EXTRAS].find((f) => f.id === id) as Feature;

// the order the page walks through the leash
const CHAPTERS: { id: Exclude<ChapterId, "overview">; chip: string }[] = [
  { id: "retractable-leash", chip: "5m retractable" },
  { id: "lock-button", chip: "Lock" },
  { id: "led-flashlight", chip: "LED light" },
  { id: "foldable-bowl", chip: "Foldable bowl" },
  { id: "kibble-storage", chip: "Food storage" },
  { id: "waste-bag-dispenser", chip: "Poop bags" },
  { id: "ergonomic-handle", chip: "Grip" },
];

export function ProductExperience() {
  const viewer = useRef<HTMLDivElement>(null);
  const buy = useRef<HTMLElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const current = useRef<ChapterId | null>(null);
  const [active, setActive] = useState<ChapterId>("overview");
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [qty, setQty] = useState(1);
  const [barOn, setBarOn] = useState(false);

  const refs = useMemo<ProductRefs>(
    () => ({
      channels: restChannels(),
      pose: pose({ x: 0, y: -0.6, rx: 0.2, ry: -1.3, s: 0.86 }),
      spin: { ry: 0, rx: 0 },
      offset: pose(),
      camera: cam(),
      world: { night: 0 },
    }),
    [],
  );

  const play = useCallback(
    (id: ChapterId, replay = false) => {
      if (!replay && current.current === id) return;
      current.current = id;
      setActive(id);
      tl.current?.kill();
      const t = chapterTimeline(id, refs, viewer.current);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) t.progress(1);
      tl.current = t;
    },
    [refs],
  );

  const onReady = useCallback(() => setReady(true), []);

  // opening move once the model is on screen
  useEffect(() => {
    if (ready) play("overview", true);
  }, [ready, play]);

  // the chapter crossing the middle of the screen drives the viewer
  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>("[data-chapter]");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) play(e.target.getAttribute("data-chapter") as ChapterId);
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [play]);

  // pause rendering once the viewer has scrolled away
  useEffect(() => {
    const el = viewer.current?.parentElement;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // sticky buy bar on small screens once the buy box is gone
  useEffect(() => {
    const el = buy.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setBarOn(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // drag to turn
  const drag = useRef<{ x: number; y: number; ry: number; rx: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ry: refs.spin.ry, rx: refs.spin.rx };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    refs.spin.ry = d.ry + (e.clientX - d.x) * 0.009;
    refs.spin.rx = Math.max(-0.6, Math.min(0.6, d.rx + (e.clientY - d.y) * 0.004));
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") refs.spin.ry -= 0.3;
    else if (e.key === "ArrowRight") refs.spin.ry += 0.3;
    else return;
    e.preventDefault();
  };

  return (
    <div className="pdp">
      <div className="pdp__viewer-wrap">
        <div ref={viewer} className="pdp__viewer" data-ready={ready || undefined}>
          <div className="pdp__studio" aria-hidden="true" />
          <div className="pdp__night" aria-hidden="true" />
          <div
            className="pdp__canvas"
            role="img"
            aria-label="3D model of the OnDogGo leash. Drag, or use the arrow keys, to turn it."
            tabIndex={0}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          >
            <ProductScene refs={refs} active={visible} onReady={onReady} />
          </div>
          <p className="pdp__hint" aria-hidden="true">
            Drag to turn it
          </p>
          <div className="pdp__chips" role="group" aria-label="Play a feature on the 3D model">
            {CHAPTERS.map((c) => (
              <button key={c.id} type="button" aria-pressed={active === c.id} onClick={() => play(c.id, true)}>
                {c.chip}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pdp__content">
        <section ref={buy} className="pdp__buy" data-chapter="overview" aria-labelledby="product-title">
          <p className="label pdp__eyebrow">5-in-1 multifunctional leash</p>
          <h1 id="product-title" className="pdp__title">
            The OnDogGo All-In-One Leash
          </h1>
          <p className="pdp__price">{formatPeso(PRODUCT.price)}</p>
          <p className="pdp__lede">
            One compact, hand-friendly tool that replaces the five things you used to carry on every walk. It has a
            retractable leash, poop bag dispenser, foldable bowl, food storage, and an LED flashlight, all in one warm,
            rounded design made for modern pet parents.
          </p>
          <FlavorPicker size="lg" />
          <div className="pdp__buy-row">
            <QtyStepper value={qty} onChange={setQty} />
            <AddToCartButton qty={qty} className="btn btn--primary pdp__add" />
          </div>
          <ul className="pdp__assure">
            <li>7-day warranty</li>
            <li>7-day easy returns</li>
            <li>Pay by GCash or BDO bank transfer.</li>
            <li>Shipping nationwide, or meet up along Katipunan.</li>
            <li>A roll of poop bags comes in the box.</li>
          </ul>
        </section>

        {CHAPTERS.map((c, i) => {
          const f = byId(c.id);
          return (
            <section key={c.id} id={c.id} className={`chapter chapter--${c.id}`} data-chapter={c.id} aria-labelledby={`${c.id}-title`}>
              <span className="chapter__num" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h2 id={`${c.id}-title`} className="chapter__title">
                {f.title}
              </h2>
              <p className="chapter__body">{f.body ?? f.line}</p>
              {f.steps.length > 0 && (
                <ol className="steps">
                  {f.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              )}
              {f.photo && (
                <div className="chapter__photo">
                  <Image src={f.photo.src} alt={f.photo.alt} fill sizes="(min-width: 900px) 40vw, 90vw" className="cover" />
                </div>
              )}
              <button type="button" className="chapter__replay" onClick={() => play(c.id, true)}>
                Play it again
              </button>
            </section>
          );
        })}
      </div>

      <div className="buybar" data-on={barOn || undefined} inert={!barOn}>
        <span className="buybar__name">ondoggo leash</span>
        <span className="buybar__price">{formatPeso(PRODUCT.price * qty)}</span>
        <AddToCartButton qty={qty} label="Add to cart" className="btn btn--primary buybar__btn" />
      </div>
    </div>
  );
}
