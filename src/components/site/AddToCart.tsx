"use client";

import { useId } from "react";
import { PRODUCT, FLAVORS, flavorById, type FlavorId } from "@/lib/catalog";
import { formatPeso } from "@/lib/format";
import { useCart, useFlavor, usePacking } from "@/lib/store";

type Props = {
  qty?: number;
  className?: string;
  /** Label shown on the button; defaults to "Add to cart · ₱1,499". */
  label?: string;
  flavor?: FlavorId;
};

/** Adds the selected colourway, then plays the packing animation. */
export function AddToCartButton({ qty = 1, className = "btn btn--primary", label, flavor }: Props) {
  const selected = useFlavor((s) => s.flavor);
  const add = useCart((s) => s.add);
  const play = usePacking((s) => s.play);
  const busy = usePacking((s) => s.request !== null);
  const f = flavor ?? selected;
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={() => {
        add(f, qty);
        play({ kind: "cart", flavor: f, qty });
      }}
    >
      {label ?? (
        <>
          Add to cart <span aria-hidden="true">·</span> {formatPeso(PRODUCT.price * qty)}
        </>
      )}
      <span className="sr-only"> ({flavorById(f)?.name})</span>
    </button>
  );
}

/** Two-colourway picker. Changing it recolours every 3D view live. */
export function FlavorPicker({ className = "", size = "md" }: { className?: string; size?: "md" | "lg" }) {
  const { flavor, setFlavor } = useFlavor();
  const name = useId();
  return (
    <fieldset className={`flavor-picker flavor-picker--${size} ${className}`}>
      <legend className="flavor-picker__legend">Colourway</legend>
      <div className="flavor-picker__options">
        {FLAVORS.map((f) => (
          <label key={f.id} className="flavor-picker__option" data-active={flavor === f.id || undefined}>
            <input
              type="radio"
              name={name}
              value={f.id}
              checked={flavor === f.id}
              onChange={() => setFlavor(f.id)}
            />
            <span className="flavor-picker__swatch" aria-hidden="true" style={{ "--a": f.swatch[0], "--b": f.swatch[1] } as React.CSSProperties} />
            <span className="flavor-picker__name">{f.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function QtyStepper({ value, onChange, label = "Quantity" }: { value: number; onChange: (n: number) => void; label?: string }) {
  const id = useId();
  return (
    <div className="qty">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <button type="button" aria-label="Decrease quantity" onClick={() => onChange(Math.max(1, value - 1))} disabled={value <= 1}>
        −
      </button>
      <input
        id={id}
        inputMode="numeric"
        pattern="[0-9]*"
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
          if (!Number.isNaN(n)) onChange(Math.min(PRODUCT.maxPerOrder, Math.max(1, n)));
        }}
      />
      <button type="button" aria-label="Increase quantity" onClick={() => onChange(Math.min(PRODUCT.maxPerOrder, value + 1))} disabled={value >= PRODUCT.maxPerOrder}>
        +
      </button>
    </div>
  );
}
