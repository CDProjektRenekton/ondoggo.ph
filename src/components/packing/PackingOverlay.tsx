"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { usePacking, type PackingRequest } from "@/lib/store";
import { flavorById } from "@/lib/catalog";
import { useReducedMotion } from "@/lib/use-reduced-motion";

const PackingCanvas = dynamic(() => import("./PackingCanvas"), { ssr: false });

const opening = (r: PackingRequest) =>
  r.kind === "cart" ? `Packing ${flavorById(r.flavor)?.name ?? ""} into an ondoggo box` : `Packing order ${r.orderId}`;

/**
 * Plays the "into the official box" moment. For the cart, the packed box then
 * flies into the cart button. For an order, the box gets its order label.
 * Any click or key skips to the end; reduced motion skips the film entirely.
 */
export function PackingOverlay() {
  const request = usePacking((s) => s.request);
  const done = usePacking((s) => s.done);
  const land = usePacking((s) => s.land);
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const skipBtn = useRef<HTMLButtonElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [closing, setClosing] = useState<{ request: PackingRequest; text: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // fetch the packing scene while the browser is idle so the film starts at once
  useEffect(() => {
    const load = () => void import("./PackingCanvas");
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(load, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(load, 2500);
    return () => clearTimeout(t);
  }, []);

  const finish = useCallback(() => {
    const r = usePacking.getState().request;
    if (!r) return;
    if (r.kind === "cart") land();
    else r.onDone();
    tlRef.current?.kill();
    tlRef.current = null;
    done();
    returnFocus.current?.focus?.({ preventScroll: true });
    returnFocus.current = null;
  }, [done, land]);

  const skip = useCallback(() => {
    const tl = tlRef.current;
    if (tl) tl.progress(1);
    else finish();
  }, [finish]);

  // reduced motion: no film, same outcome, a short note instead
  useEffect(() => {
    if (!reduced) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsub = usePacking.subscribe((s, prev) => {
      const r = s.request;
      if (!r || r === prev.request) return;
      if (r.kind === "cart") {
        setToast(`${flavorById(r.flavor)?.name ?? "Leash"} added to your cart`);
        clearTimeout(timer);
        timer = setTimeout(() => setToast(null), 2600);
      }
      finish();
    });
    return () => {
      unsub();
      clearTimeout(timer);
    };
  }, [reduced, finish]);

  // keyboard: any of these keys skips; focus sits on the skip button meanwhile
  useEffect(() => {
    if (!request || reduced) return;
    returnFocus.current = document.activeElement as HTMLElement | null;
    skipBtn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        skip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [request, reduced, skip]);

  const onTimeline = useCallback(
    (tl: gsap.core.Timeline) => {
      tlRef.current = tl;
      const r = usePacking.getState().request;
      if (!r) return;
      if (r.kind === "cart") {
        tl.add(() => {
          const target = document.querySelector("[data-cart-target]");
          const el = stage.current;
          if (!target || !el) return;
          const a = target.getBoundingClientRect();
          const b = el.getBoundingClientRect();
          const dx = a.left + a.width / 2 - (b.left + b.width / 2);
          const dy = a.top + a.height / 2 - (b.top + b.height / 2) + b.height * 0.06;
          gsap.to(el, { x: dx, y: dy, scale: 0.05, duration: 0.6, ease: "power3.in" });
          gsap.to(root.current, { backgroundColor: "rgba(42,8,14,0)", duration: 0.6, ease: "power1.in" });
        }, 2.35);
        tl.add(finish, 2.98);
      } else {
        tl.add(() => setClosing({ request: r, text: `Order ${r.orderId} is packed. Thank woo, pawrent!` }), 2.5);
        tl.add(finish, 3.9);
      }
    },
    [finish],
  );

  if (!request || reduced) {
    return toast ? (
      <div className="toast" role="status">
        {toast}
      </div>
    ) : null;
  }

  const caption = closing?.request === request ? closing.text : opening(request);

  return (
    <div ref={root} className="packing" role="dialog" aria-modal="true" aria-label="Packing animation" onClick={skip}>
      <div ref={stage} className="packing__stage">
        <PackingCanvas request={request} onTimeline={onTimeline} />
      </div>
      <p className="packing__caption" aria-live="polite">
        {caption}
      </p>
      <button
        ref={skipBtn}
        type="button"
        className="packing__skip"
        onClick={(e) => {
          e.stopPropagation();
          skip();
        }}
      >
        Skip
      </button>
    </div>
  );
}
