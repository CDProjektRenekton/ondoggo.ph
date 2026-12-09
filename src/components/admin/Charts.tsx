"use client";

// Small, dependency-free SVG charts for the admin. One y-axis each; hover,
// focus and arrow keys show the exact values, and every chart has a table view.

import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatPeso } from "@/lib/format";

export type Unit = "peso" | "count";

const H = 220;
const PAD = { top: 12, right: 12, bottom: 24, left: 52 };
const plotH = H - PAD.top - PAD.bottom;

/** Draws at the chart's real width, so text and marks keep their size on any screen. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w, w - PAD.left - PAD.right] as const;
}

const full = (v: number, unit: Unit) => (unit === "peso" ? formatPeso(v) : v.toLocaleString("en-PH"));
function tick(v: number, unit: Unit, max: number) {
  const s = max >= 10_000 ? (v >= 1000 ? `${+(v / 1000).toFixed(1)}K` : String(v)) : v.toLocaleString("en-PH");
  return unit === "peso" ? `₱${s}` : s;
}

/** A clean axis maximum and 4 tick values. */
function scale(max: number) {
  if (max <= 0) return { top: 4, ticks: [0, 1, 2, 3, 4] };
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const stepInt = Math.max(1, Math.ceil(step));
  return { top: stepInt * 4, ticks: [0, 1, 2, 3, 4].map((i) => i * stepInt) };
}

const dayLabel = (iso: string, long = false) =>
  new Date(`${iso}T00:00:00+08:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric", weekday: long ? "short" : undefined, timeZone: "Asia/Manila" });

function xTicks(n: number, plotW: number) {
  const want = Math.min(n, Math.max(2, Math.floor(plotW / 90)));
  return Array.from({ length: want }, (_, i) => Math.round((i * (n - 1)) / Math.max(1, want - 1)));
}

function useActive(n: number, W: number, plotW: number) {
  const [active, setActive] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const box = ref.current!.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W - PAD.left;
    setActive(Math.max(0, Math.min(n - 1, Math.floor((x / plotW) * n))));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setActive((a) => Math.max(0, Math.min(n - 1, (a ?? (e.key === "ArrowRight" ? -1 : n)) + (e.key === "ArrowRight" ? 1 : -1))));
    } else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(n - 1);
    else if (e.key === "Escape") setActive(null);
  };
  return { active, setActive, ref, onMove, onKey };
}

function Axis({ ticks, top, unit, days, W, plotW }: { ticks: number[]; top: number; unit: Unit; days: string[]; W: number; plotW: number }) {
  return (
    <g fontSize="11.5" fill="var(--ink-2)">
      {ticks.map((t) => {
        const y = PAD.top + plotH - (t / top) * plotH;
        return (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="var(--adm-grid)" strokeWidth="1" />
            <text x={PAD.left - 8} y={y + 4} textAnchor="end" className="num">
              {tick(t, unit, top)}
            </text>
          </g>
        );
      })}
      {xTicks(days.length, plotW).map((i) => (
        <text key={i} x={PAD.left + ((i + 0.5) / days.length) * plotW} y={H - 6} textAnchor="middle">
          {dayLabel(days[i])}
        </text>
      ))}
    </g>
  );
}

function TableView({ days, cols }: { days: string[]; cols: { name: string; unit: Unit; values: number[] }[] }) {
  return (
    <details className="adm-table-view">
      <summary>Show as table</summary>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Day</th>
              {cols.map((c) => (
                <th key={c.name} className="r">
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((d, i) => (
              <tr key={d}>
                <td>{dayLabel(d, true)}</td>
                {cols.map((c) => (
                  <td key={c.name} className="r">
                    {full(c.values[i], c.unit)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Columns for one measure per day, e.g. sales. */
export function DailyColumns({ title, days, values, unit, color, extra }: { title: string; days: string[]; values: number[]; unit: Unit; color: string; extra?: { name: string; values: number[] } }) {
  const n = days.length;
  const { top, ticks } = useMemo(() => scale(Math.max(...values, 0)), [values]);
  const [wrap, W, plotW] = useWidth();
  const { active, setActive, ref, onMove, onKey } = useActive(n, W, plotW);
  const live = useId();
  const band = plotW / n;
  const bw = Math.max(2, Math.min(24, band - 2));

  return (
    <div ref={wrap} className="adm-chart" tabIndex={0} role="group" aria-label={`${title}. Use the arrow keys to read each day.`} aria-describedby={live} onKeyDown={onKey} onBlur={() => setActive(null)}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} onPointerMove={onMove} onPointerLeave={() => setActive(null)} aria-hidden="true">
        <Axis ticks={ticks} top={top} unit={unit} days={days} W={W} plotW={plotW} />
        {values.map((v, i) => {
          if (v <= 0) return null;
          const h = Math.max(2, (v / top) * plotH);
          const x = PAD.left + i * band + (band - bw) / 2;
          const y = PAD.top + plotH - h;
          const r = Math.min(4, bw / 2, h);
          return (
            <path
              key={i}
              d={`M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${y + h} Z`}
              fill={color}
              opacity={active === null || active === i ? 1 : 0.45}
            />
          );
        })}
      </svg>
      {active !== null && (
        <div className="adm-chart__tip" style={{ left: `${((PAD.left + (active + 0.5) * band) / W) * 100}%` }}>
          <b className="num">{full(values[active], unit)}</b>
          {extra && (
            <span>
              {extra.values[active]} {extra.name}
              <br />
            </span>
          )}
          <span>{dayLabel(days[active], true)}</span>
        </div>
      )}
      <p id={live} aria-live="polite" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
        {active !== null ? `${dayLabel(days[active], true)}: ${full(values[active], unit)}` : ""}
      </p>
      <TableView days={days} cols={[{ name: title, unit, values }, ...(extra ? [{ name: extra.name, unit: "count" as Unit, values: extra.values }] : [])]} />
    </div>
  );
}

/** Lines for one or more counts per day on one shared axis (e.g. page views and visitors). */
export function DailyLines({ title, days, series }: { title: string; days: string[]; series: { name: string; color: string; values: number[] }[] }) {
  const n = days.length;
  const { top, ticks } = useMemo(() => scale(Math.max(0, ...series.flatMap((s) => s.values))), [series]);
  const [wrap, W, plotW] = useWidth();
  const { active, setActive, ref, onMove, onKey } = useActive(n, W, plotW);
  const live = useId();
  const band = plotW / n;
  const x = (i: number) => PAD.left + (i + 0.5) * band;
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;

  return (
    <div ref={wrap} className="adm-chart" tabIndex={0} role="group" aria-label={`${title}. Use the arrow keys to read each day.`} aria-describedby={live} onKeyDown={onKey} onBlur={() => setActive(null)}>
      {series.length > 1 && (
        <ul className="adm-legend">
          {series.map((s) => (
            <li key={s.name}>
              <i style={{ background: s.color }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} onPointerMove={onMove} onPointerLeave={() => setActive(null)} aria-hidden="true">
        <Axis ticks={ticks} top={top} unit="count" days={days} W={W} plotW={plotW} />
        {series.length === 1 && (
          <path
            d={`M${x(0)},${y(0)} ${series[0].values.map((v, i) => `L${x(i)},${y(v)}`).join(" ")} L${x(n - 1)},${y(0)} Z`}
            fill={series[0].color}
            opacity="0.1"
          />
        )}
        {series.map((s) => (
          <polyline key={s.name} points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {active !== null && (
          <g>
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--ink-3)" strokeWidth="1" />
            {series.map((s) => (
              <circle key={s.name} cx={x(active)} cy={y(s.values[active])} r="4" fill={s.color} stroke="#fff" strokeWidth="2" />
            ))}
          </g>
        )}
      </svg>
      {active !== null && (
        <div className="adm-chart__tip" style={{ left: `${(x(active) / W) * 100}%` }}>
          {series.map((s) => (
            <div key={s.name}>
              <i style={{ background: s.color }} />
              <b className="num" style={{ display: "inline" }}>
                {s.values[active].toLocaleString("en-PH")}
              </b>{" "}
              <span>{s.name}</span>
            </div>
          ))}
          <span>{dayLabel(days[active], true)}</span>
        </div>
      )}
      <p id={live} aria-live="polite" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
        {active !== null ? `${dayLabel(days[active], true)}: ${series.map((s) => `${s.values[active]} ${s.name}`).join(", ")}` : ""}
      </p>
      <TableView days={days} cols={series.map((s) => ({ name: s.name, unit: "count" as Unit, values: s.values }))} />
    </div>
  );
}

/** Ranked horizontal bars: name, bar and figure per row. */
export function RankedBars({ rows, color, unit = "count", empty }: { rows: { label: string; value: number; note?: string }[]; color: string; unit?: Unit; empty: string }) {
  if (!rows.length) return <p className="adm-empty">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="adm-bars">
      {rows.map((r) => (
        <li key={r.label} title={r.note ? `${r.label}: ${r.note}` : r.label}>
          <span className="adm-bars__name">{r.label}</span>
          <span className="adm-bars__value">{full(r.value, unit)}</span>
          <span className="adm-bars__track" aria-hidden="true">
            <span className="adm-bars__fill" style={{ display: "block", width: `${(r.value / max) * 100}%`, background: color }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
