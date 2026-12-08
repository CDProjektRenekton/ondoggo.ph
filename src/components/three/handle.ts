import * as THREE from "three";
import { toU } from "./geometry";

// The handle, rebuilt from the studio side photo and the phone photos of all
// six sides.
//
// The grip and the top bar are one bent tube. A spine runs up the middle of
// the grip, round the rear corner and along the top bar; at every station the
// cross-section reaches out to the traced silhouette on each side, so the
// side view stays exactly the photo. The grip's section is round, the same
// size as the waste-bag cover under it; the top bar's is a fuller rounded
// rectangle. The rubber pad sits in a shallow recess on top of the bar.
//
// Under the bar, the section grows a thinner web that joins the handle to the
// drum. The bar's round underside overhangs the web: that is the crease seen
// in the photos. The front of the bar is cut on a raked plane for the lamp,
// under a clear hood.

/** Back of the grip, round the rear corner, along the top and past the nose. */
const OUTER_PX: [number, number][] = [
  [205, 780], [204, 758], [199, 735], [199, 700], [202, 660], [208, 622], [216, 590], [226, 560], [238, 532], [250, 507],
  [259, 484], [266, 462], [272, 442], [284, 425], [300, 395], [330, 376], [380, 358], [450, 345], [540, 336], [630, 334],
  [700, 339], [740, 347], [770, 357], [792, 370], [810, 385], [834, 402],
];
/**
 * Front of the grip, round the top of the opening, then the underside of the
 * bar: a little below the visible crease, where the bar's flank meets the web.
 */
const TUBE_INNER_PX: [number, number][] = [
  [344, 780], [344, 752], [345, 732], [348, 705], [350, 675], [351, 640], [349, 605], [345, 575], [342, 548], [345, 527],
  [353, 511], [366, 498], [384, 487], [400, 481], [420, 474], [440, 469], [480, 459], [520, 453], [560, 451], [600, 449],
  [640, 448], [680, 449], [720, 457], [760, 472], [800, 487], [840, 500],
];
/**
 * Lower edge of the web: down the far side of the grip opening, then inside
 * the drum, and out under the lamp to the cord exit.
 */
const WEB_LOWER_PX: [number, number][] = [
  [392, 452], [397, 466], [402, 478], [410, 486], [418, 490], [436, 504], [452, 524], [462, 542], [482, 552], [520, 546], [570, 530], [620, 524], [680, 524],
  [740, 510], [780, 498], [800, 490],
];
/** Middle of the tube, from just inside the waste-bag cover to past the nose. */
const SPINE_PX: [number, number][] = [
  [274, 764], [274, 700], [277, 640], [282, 580], [292, 530], [305, 490], [325, 455], [355, 428], [395, 410], [450, 404],
  [540, 395], [630, 391], [700, 397], [760, 413], [800, 430], [840, 446],
];
const GRIP_END = 4; // spine point where the straight grip ends
const BAR_START = 8; // spine point where the top bar (and the web) begins

/** Half-thickness of the web, against the bar's 0.77. */
const WEB_HALF = 0.52;
/** How round the web's free edge is. */
const WEB_EDGE = 0.26;
/** Along the bar, the web's leading edge thickens from nothing over this length: its rounded end. */
const WEB_NOSE = 0.2;

/** Lamp face: a plane through these two points of the side view, raked back at the top. */
const RAKE_TOP = toU(776, 362);
const RAKE_BOTTOM = toU(800, 478);

const PAD = {
  /** Rear and front ends of the pad along the bar (x). */
  x0: -1.96,
  x1: -0.06,
  /** How far round the bar the pad wraps from the top, in section angle. */
  phi: 1.0,
  /** Depth of the recess it sits in. */
  depth: 0.03,
  /** The rear edge leans forward going down the side. */
  rearSlant: 0.2,
  frontRound: 0.09,
};

const STEP = 0.015; // station spacing along the spine
const NP = 20; // section samples across the pad
const NR = 2; // samples down each side of the recess
const NO = 16; // samples down each upper flank
const N1 = 10; // samples down each lower flank of the bar, to the crease
const N2 = 22; // samples down the web face and round its edge
const NI = N1 + N2;
/** Samples per station. */
const M = NP + 1 + NR + NO + (2 * NI + 1) + NO + NR;
const K_INNER = NP + 1 + NR + NO + NI; // the inner extreme: grip front / web edge
const PHI_MIN = 0.12; // pad span used where there is no pad, so the grid stays even
const RAMP = 0.04; // angle over which the recess climbs back to the surface

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function polyline(px: [number, number][], step = 0.01) {
  const curve = new THREE.CatmullRomCurve3(
    px.map(([x, y]) => {
      const v = toU(x, y);
      return new THREE.Vector3(v.x, v.y, 0);
    }),
    false,
    "centripetal",
  );
  const n = Math.max(8, Math.ceil(curve.getLength() / step));
  return curve.getSpacedPoints(n).map((p) => new THREE.Vector2(p.x, p.y));
}

const cross = (a: THREE.Vector2, b: THREE.Vector2) => a.x * b.y - a.y * b.x;

/** Distance along a ray to the nearest crossing of an open polyline, or null. */
function rayHit(poly: THREE.Vector2[], o: THREE.Vector2, d: THREE.Vector2) {
  let best: number | null = null;
  const e = new THREE.Vector2();
  const w = new THREE.Vector2();
  for (let i = 0; i < poly.length - 1; i++) {
    e.subVectors(poly[i + 1], poly[i]);
    const den = cross(d, e);
    if (Math.abs(den) < 1e-9) continue;
    w.subVectors(poly[i], o);
    const t = cross(w, e) / den;
    const s = cross(w, d) / den;
    if (s >= 0 && s <= 1 && t > 1e-5 && (best === null || t < best)) best = t;
  }
  return best;
}

const rakeNormal = (() => {
  const d = new THREE.Vector2().subVectors(RAKE_BOTTOM, RAKE_TOP).normalize();
  const n = new THREE.Vector2(-d.y, d.x);
  return n.x < 0 ? n.negate() : n; // points forward (+x), tipped up
})();
const beyondRake = (x: number, y: number, ahead = 0) =>
  (x - RAKE_TOP.x) * rakeNormal.x + (y - RAKE_TOP.y) * rakeNormal.y - ahead;

type Station = {
  c: THREE.Vector2;
  /** Unit tangent of the spine. */
  t: THREE.Vector2;
  /** In-plane normal, towards the outer (back / top) edge. */
  m: THREE.Vector2;
  /** Reach of the tube towards the outer and the inner edge. */
  ao: number;
  ai: number;
  /** Reach of the web below the bar (0: no web here). */
  aw: number;
  /** Half-thickness of the tube across the seam (z). */
  b: number;
  /** Superellipse exponent of the tube: 2 is round. */
  p: number;
  /** Half-angle of the pad at this station (0 = no pad). */
  pad: number;
  /** Distance along the spine, and the web's half-thickness here. */
  s: number;
  wz: number;
};

function stations() {
  const outer = polyline(OUTER_PX);
  const inner = polyline(TUBE_INNER_PX);
  const webLower = polyline(WEB_LOWER_PX);
  const spine = new THREE.CatmullRomCurve3(
    SPINE_PX.map(([x, y]) => {
      const v = toU(x, y);
      return new THREE.Vector3(v.x, v.y, 0);
    }),
    false,
    "centripetal",
  );
  const length = spine.getLength();
  const n = Math.ceil(length / STEP);
  const anchor = (i: number) => {
    const q = toU(...SPINE_PX[i]);
    let best = 0;
    let bd = Infinity;
    for (let k = 0; k <= n; k++) {
      const p = spine.getPointAt(k / n);
      const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    return (best / n) * length;
  };
  const sGrip = anchor(GRIP_END);
  const sBar = anchor(BAR_START);

  const out: Station[] = [];
  for (let k = 0; k <= n; k++) {
    const p3 = spine.getPointAt(k / n);
    const t3 = spine.getTangentAt(k / n);
    const c = new THREE.Vector2(p3.x, p3.y);
    const t = new THREE.Vector2(t3.x, t3.y).normalize();
    const m = new THREE.Vector2(-t.y, t.x);
    const down = m.clone().negate();
    const prev = out[out.length - 1];
    const ao = rayHit(outer, c, m) ?? prev?.ao ?? 0.6;
    const ai = rayHit(inner, c, down) ?? prev?.ai ?? 0.6;
    const s = (k / n) * length;
    // the web hangs under the top bar only (its edge is resolved below)
    const aw = s >= sBar - 0.6 ? (rayHit(webLower, c, down) ?? 0) : 0;
    // round grip the size of the bag cover, a little slimmer round the rear
    // corner, the full bar width along the top, easing in at the nose
    let b = 0.72;
    b = lerp(b, 0.69, smooth(sGrip, (sGrip + sBar) / 2, s));
    b = lerp(b, 0.77, smooth(sBar - 0.1, sBar + 0.7, s));
    b = lerp(b, 0.735, smooth(0.5, 1.4, c.x));
    const p = 2 + 0.5 * smooth(sGrip, sBar + 0.4, s);
    let pad = 0;
    if (s > sBar && c.x >= PAD.x0 && c.x <= PAD.x1) {
      pad = PAD.phi * Math.min(1, (c.x - PAD.x0) / PAD.rearSlant + 0.05);
      const f = c.x - (PAD.x1 - PAD.frontRound);
      if (f > 0) pad *= Math.sqrt(Math.max(0, 1 - (f / PAD.frontRound) ** 2));
      pad = Math.max(pad, PHI_MIN);
    }
    out.push({ c, t, m, ao, ai, aw, b, p, pad, s, wz: Math.min(WEB_HALF, b * 0.9) });
  }
  // even out the measured reaches
  const sm = (key: "ao" | "ai" | "aw") => {
    const v = out.map((st) => st[key]);
    out.forEach((st, i) => {
      if (key === "aw" && v[i] === 0) return;
      let sum = 0;
      let w = 0;
      for (let j = -3; j <= 3; j++) {
        const q = v[i + j];
        if (q === undefined || (key === "aw" && q === 0)) continue;
        const wt = 4 - Math.abs(j);
        sum += q * wt;
        w += wt;
      }
      st[key] = sum / w;
    });
  };
  sm("ao");
  sm("ai");
  sm("aw");
  // Over the web, the traced underside is the crease, where the bar's round
  // lip turns in to meet the web: the lip itself goes on below it, inside the
  // web. The web shows only where it reaches past the crease. Its edge comes
  // out of the crease at the grip opening and goes back into it under the
  // lamp, so the section changes smoothly everywhere.
  const s0 = out.find((st) => st.aw > 0)?.s ?? 0;
  const front = out.map((st) => smooth(-0.5, -0.28, beyondRake(st.c.x, st.c.y)));
  const traced = out.map((st) => st.ai);
  // how deep the lip may go: to where the traced line is the crease, but
  // always well inside the web
  const room = out.map((st) => (st.aw > 0 ? st.aw - 0.14 : 0));
  const deep = out.map((st, i) => {
    if (st.aw === 0) return traced[i];
    const target = Math.min(traced[i] / creaseRatio(st), Math.max(traced[i], room[i]));
    return lerp(target, traced[i], front[i]);
  });
  // spread that over a longer run so the bar's underside changes gently
  const R = 12;
  out.forEach((st, i) => {
    let sum = 0;
    let w = 0;
    for (let j = -R; j <= R; j++) {
      const q = deep[i + j];
      if (q === undefined) continue;
      const wt = R + 1 - Math.abs(j);
      sum += q * wt;
      w += wt;
    }
    const d = sum / w;
    st.ai = st.aw > 0 ? Math.max(traced[i], Math.min(d, room[i] + 0.04)) : Math.max(traced[i], d);
  });
  out.forEach((st, i) => {
    if (st.aw === 0) return;
    // the web's leading end is rounded: it thickens from nothing
    const f = Math.min(1, (st.s - s0) / WEB_NOSE);
    st.wz *= Math.sqrt(Math.max(0, 1 - (1 - f) ** 2));
    const uc = creaseDepth(st);
    const aw = lerp(st.aw, uc - 0.03, front[i]);
    st.aw = aw > uc + 0.004 ? aw : 0;
  });
  return out;
}

const webHalf = (st: Station) => st.wz;
const creaseRatio = (st: Station) => Math.pow(1 - Math.pow(webHalf(st) / st.b, st.p), 1 / st.p);
/** Depth below the spine where the bar's underside meets the web face. */
const creaseDepth = (st: Station) => st.ai * creaseRatio(st);

/** Upper half of the section (towards the outer edge): a superellipse. */
function upperPoint(st: Station, phi: number, grow: number, out: THREE.Vector3) {
  const cs = Math.cos(phi);
  const sn = Math.sin(phi);
  const e = 2 / st.p;
  const a = (cs >= 0 ? st.ao : st.ai) + grow;
  const u = a * Math.sign(cs) * Math.pow(Math.abs(cs), e);
  const z = (st.b + grow) * Math.sign(sn) * Math.pow(Math.abs(sn), e);
  return out.set(st.c.x + st.m.x * u, st.c.y + st.m.y * u, z);
}

/**
 * Lower half of the section as (depth below the spine, z) pairs, from the
 * flank (0, b) down to the inner extreme (reach, 0): N1 samples to the crease
 * where the bar's underside meets the web face, then N2 down the web and
 * round its edge. Without a web the same split falls on the bar's own curve.
 */
function lowerProfile(st: Station) {
  const { ai, b, p } = st;
  const w = webHalf(st);
  const uc = creaseDepth(st);
  const hasWeb = st.aw > uc;
  // split where the full-thickness web would meet the bar, so the samples
  // do not jump about where the web's rounded end thickens
  const split = Math.min(uc, st.ai * Math.pow(1 - Math.pow(Math.min(WEB_HALF, b * 0.9) / b, p), 1 / p));
  const reach = hasWeb ? Math.max(st.aw, ai) : ai;
  const tube = (u: number) => (u < ai ? b * Math.pow(1 - Math.pow(u / ai, p), 1 / p) : 0);
  const r = hasWeb ? Math.min(WEB_EDGE, Math.max(0.03, (st.aw - uc) * 0.7)) : 0;
  const web = (u: number) => {
    if (!hasWeb || u >= st.aw) return 0;
    const f = u - (st.aw - r);
    return f <= 0 ? w : w * Math.sqrt(Math.max(0, 1 - (f / r) ** 2));
  };
  const zAt = (u: number) => Math.max(tube(u), web(u));

  const seg = (u0: number, u1: number) => {
    const pts: [number, number][] = [];
    const F = 120;
    for (let i = 0; i <= F; i++) {
      const u = u0 + ((u1 - u0) * i) / F;
      pts.push([u, zAt(u)]);
    }
    // the curve turns vertical at its far end: sample that tightly
    for (let j = 7; j <= 16; j++) {
      const u = u1 - (u1 - u0) * Math.pow(2, -j);
      pts.splice(pts.length - 1, 0, [u, zAt(u)]);
    }
    pts[pts.length - 1] = [u1, u1 === reach ? 0 : zAt(u1)];
    return pts;
  };
  const resample = (pts: [number, number][], count: number) => {
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = acc[acc.length - 1];
    const out: [number, number][] = [];
    let j = 0;
    for (let i = 0; i <= count; i++) {
      const target = (total * i) / count;
      while (j < acc.length - 2 && acc[j + 1] < target) j++;
      const span = acc[j + 1] - acc[j] || 1;
      const f = (target - acc[j]) / span;
      out.push([lerp(pts[j][0], pts[j + 1][0], f), lerp(pts[j][1], pts[j + 1][1], f)]);
    }
    return out;
  };
  const a = resample(seg(0, split), N1);
  const c = resample(seg(split, reach), N2);
  return [...a, ...c.slice(1)]; // NI + 1 points
}

/** Section points of one station, in ring order. */
function ring(st: Station, recess: number) {
  const a = st.pad > 0 ? st.pad : PHI_MIN;
  const pts: THREE.Vector3[] = [];
  const weight: number[] = [];
  const up = (phi: number, wgt: number) => {
    pts.push(upperPoint(st, phi, 0, new THREE.Vector3()));
    weight.push(wgt);
  };
  for (let k = 0; k <= NP; k++) up(-a + (2 * a * k) / NP, 1);
  for (let j = 1; j <= NR; j++) up(a + (RAMP * j) / NR, 1 - j / NR);
  const flank = Math.PI / 2 - a - RAMP;
  for (let j = 1; j <= NO; j++) up(a + RAMP + (flank * j) / (NO + 1), 0);
  const lower = lowerProfile(st);
  const at = (u: number, z: number) => {
    pts.push(new THREE.Vector3(st.c.x - st.m.x * u, st.c.y - st.m.y * u, z));
    weight.push(0);
  };
  lower.forEach(([u, z]) => at(u, z));
  for (let i = lower.length - 2; i >= 0; i--) at(lower[i][0], -lower[i][1]);
  for (let j = 1; j <= NO; j++) up((3 * Math.PI) / 2 + (flank * j) / (NO + 1), 0);
  for (let j = 0; j < NR; j++) up(Math.PI * 2 - a - RAMP + (RAMP * j) / NR, j / NR);
  // the pad sits in a recess: pull its samples in towards the spine
  if (recess > 0) {
    pts.forEach((v, k) => {
      const w = weight[k] * recess;
      if (w <= 0) return;
      const dx = v.x - st.c.x;
      const dy = v.y - st.c.y;
      const r = Math.hypot(dx, dy, v.z);
      const f = 1 - w / Math.max(r, 1e-3);
      v.set(st.c.x + dx * f, st.c.y + dy * f, v.z * f);
    });
  }
  return pts;
}

/** Push a point that pokes past the lamp plane back onto it, along the spine. */
function rake(v: THREE.Vector3, t: THREE.Vector2, ahead = 0) {
  const f = beyondRake(v.x, v.y, ahead);
  if (f <= 0) return v;
  const k = f / Math.max(0.2, t.x * rakeNormal.x + t.y * rakeNormal.y);
  v.x -= t.x * k;
  v.y -= t.y * k;
  return v;
}

/** Flat fan over a closed ring of points, facing `normal`. */
function fan(ring: THREE.Vector3[], normal: THREE.Vector3, pos: number[], nor: number[], idx: number[]) {
  const c = new THREE.Vector3();
  ring.forEach((p) => c.add(p));
  c.divideScalar(ring.length);
  const base = pos.length / 3;
  pos.push(c.x, c.y, c.z);
  nor.push(normal.x, normal.y, normal.z);
  ring.forEach((p) => {
    pos.push(p.x, p.y, p.z);
    nor.push(normal.x, normal.y, normal.z);
  });
  // wind so the face looks along `normal`
  const a = new THREE.Vector3().subVectors(ring[0], c);
  const b = new THREE.Vector3().subVectors(ring[1], c);
  const flip = new THREE.Vector3().crossVectors(a, b).dot(normal) < 0;
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    if (flip) idx.push(base, base + 1 + j, base + 1 + i);
    else idx.push(base, base + 1 + i, base + 1 + j);
  }
}

export type HandleGeometry = {
  /** Grip, top bar and web. Group 0 is the moulded body, group 1 the rubber pad. */
  body: THREE.BufferGeometry;
  /** Mould seams along the parting line. */
  seam: THREE.BufferGeometry;
  /** Clear hood over the nose, and the lens in front of the LEDs. */
  hood: THREE.BufferGeometry;
  lens: THREE.BufferGeometry;
  /** Where the LED cluster sits: centre of the lamp face and its tilt about z. */
  lamp: { at: THREE.Vector2; angle: number };
};

export function buildHandle(): HandleGeometry {
  const st = stations();
  // last station needed: the first whose whole section lies past the lamp plane
  const tmp = new THREE.Vector3();
  let last = st.length - 1;
  for (let i = 0; i < st.length; i++) {
    const s = st[i];
    let all = true;
    for (const phi of [0, Math.PI / 2, Math.PI]) {
      upperPoint(s, phi, 0, tmp);
      if (beyondRake(tmp.x, tmp.y) <= 0) all = false;
    }
    if (all && s.aw === 0) {
      last = i;
      break;
    }
  }
  const used = st.slice(0, last + 1);

  // ---- body: grid of stations × section samples
  const pos: number[] = [];
  const rings: THREE.Vector3[][] = [];
  used.forEach((s) => {
    const r = ring(s, s.pad > 0 ? PAD.depth : 0);
    r.forEach((v) => {
      rake(v, s.t);
      pos.push(v.x, v.y, v.z);
    });
    rings.push(r);
  });
  const bodyIdx: number[] = [];
  const padIdx: number[] = [];
  for (let i = 0; i < used.length - 1; i++) {
    const padHere = used[i].pad > 0 && used[i + 1].pad > 0;
    for (let k = 0; k < M; k++) {
      const k2 = (k + 1) % M;
      const a = i * M + k;
      const b = i * M + k2;
      const c = (i + 1) * M + k;
      const d = (i + 1) * M + k2;
      // along the spine × round the section (outer edge → +z) points inwards, so wind the other way
      (padHere && k < NP ? padIdx : bodyIdx).push(a, b, c, b, d, c);
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  body.setIndex([...bodyIdx, ...padIdx]);
  body.computeVertexNormals();
  // flat end faces: the lamp face at the front and the cover seat at the bottom
  const capPos: number[] = [];
  const capNor: number[] = [];
  const capIdx: number[] = [];
  const front = rings[rings.length - 1];
  const faceN = new THREE.Vector3(rakeNormal.x, rakeNormal.y, 0);
  fan(front, faceN, capPos, capNor, capIdx);
  const t0 = used[0].t;
  fan(rings[0], new THREE.Vector3(-t0.x, -t0.y, 0), capPos, capNor, capIdx);
  const nBody = pos.length / 3;
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.Float32BufferAttribute([...pos, ...capPos], 3));
  merged.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute([...(body.getAttribute("normal").array as Float32Array), ...capNor], 3),
  );
  const capShifted = capIdx.map((i) => i + nBody);
  merged.setIndex([...bodyIdx, ...capShifted, ...padIdx]);
  merged.addGroup(0, bodyIdx.length + capShifted.length, 0);
  merged.addGroup(bodyIdx.length + capShifted.length, padIdx.length, 1);
  body.dispose();

  // ---- seams: the parting line down the back, along the top (not over the
  // pad), up the front of the grip and round the web's edge
  const seamPos: number[] = [];
  const seamIdx: number[] = [];
  const seamRun = (pts: THREE.Vector3[], normals: THREE.Vector2[]) => {
    if (pts.length < 2) return;
    const base = seamPos.length / 3;
    pts.forEach((p, i) => {
      const n = normals[i];
      const x = p.x + n.x * 0.004;
      const y = p.y + n.y * 0.004;
      seamPos.push(x, y, -0.007, x, y, 0.007);
      if (i > 0) {
        const a = base + (i - 1) * 2;
        const b = base + i * 2;
        seamIdx.push(a, b, b + 1, a, b + 1, a + 1);
      }
    });
  };
  const run: THREE.Vector3[] = [];
  const runN: THREE.Vector2[] = [];
  const flush = () => {
    seamRun(run, runN);
    run.length = 0;
    runN.length = 0;
  };
  used.forEach((s, i) => {
    const o = rings[i][NP / 2];
    if (s.pad > 0 || beyondRake(o.x, o.y) > -0.01) flush();
    else {
      run.push(o);
      runN.push(s.m);
    }
  });
  flush();
  used.forEach((s, i) => {
    const q = rings[i][K_INNER];
    if (beyondRake(q.x, q.y) < -0.01) {
      run.push(q);
      runN.push(s.m.clone().negate());
    } else flush();
  });
  flush();
  const seam = new THREE.BufferGeometry();
  seam.setAttribute("position", new THREE.Float32BufferAttribute(seamPos, 3));
  seam.setIndex(seamIdx);

  // ---- clear hood over the nose and the lens across the lamp face
  const AHEAD = 0.07;
  const GROW = 0.04;
  const HOOD_PHI = 1.8;
  const HOOD_N = 56;
  const hoodPos: number[] = [];
  const hoodIdx: number[] = [];
  const hoodStations = used.filter((s) => beyondRake(s.c.x, s.c.y) > -0.34);
  hoodStations.forEach((s, i) => {
    for (let k = 0; k <= HOOD_N; k++) {
      const phi = -HOOD_PHI + (2 * HOOD_PHI * k) / HOOD_N;
      const v = upperPoint(s, phi, GROW, new THREE.Vector3());
      rake(v, s.t, AHEAD);
      hoodPos.push(v.x, v.y, v.z);
      if (i > 0 && k > 0) {
        const a = (i - 1) * (HOOD_N + 1) + k - 1;
        const b = a + 1;
        const c = i * (HOOD_N + 1) + k - 1;
        const d = c + 1;
        hoodIdx.push(a, b, c, b, d, c);
      }
    }
  });
  const hood = new THREE.BufferGeometry();
  hood.setAttribute("position", new THREE.Float32BufferAttribute(hoodPos, 3));
  hood.setIndex(hoodIdx);
  hood.computeVertexNormals();

  // lens: the lamp face outline, grown a touch, domed forward
  const faceC = new THREE.Vector3();
  front.forEach((p) => faceC.add(p));
  faceC.divideScalar(front.length);
  const lensPos: number[] = [];
  const lensIdx: number[] = [];
  const LENS_RINGS = 8;
  const lensRing = front.filter((_, k) => k % 3 === 0);
  const nr = lensRing.length;
  for (let r = 0; r <= LENS_RINGS; r++) {
    const f = 1 - r / LENS_RINGS; // 1 at the rim, 0 at the centre
    const dome = AHEAD + 0.06 * (1 - f * f);
    lensRing.forEach((p) => {
      lensPos.push(
        faceC.x + (p.x - faceC.x) * f * 1.03 + faceN.x * dome,
        faceC.y + (p.y - faceC.y) * f * 1.03 + faceN.y * dome,
        faceC.z + (p.z - faceC.z) * f * 1.03,
      );
    });
    if (r > 0) {
      for (let k = 0; k < nr; k++) {
        const k2 = (k + 1) % nr;
        const a = (r - 1) * nr + k;
        const b = (r - 1) * nr + k2;
        const c = r * nr + k;
        const d = r * nr + k2;
        lensIdx.push(a, c, b, b, c, d);
      }
    }
  }
  const lens = new THREE.BufferGeometry();
  lens.setAttribute("position", new THREE.Float32BufferAttribute(lensPos, 3));
  lens.setIndex(lensIdx);
  lens.computeVertexNormals();
  // make the lens face forward
  const centre = lensPos.length / 3 - 1;
  const ln = lens.getAttribute("normal");
  if (ln.getX(centre) * faceN.x + ln.getY(centre) * faceN.y < 0) {
    const ix = lens.index!.array as Uint16Array | Uint32Array;
    for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
    lens.computeVertexNormals();
  }

  // LED cluster a little above the middle of the face
  const up = new THREE.Vector2(-rakeNormal.y, rakeNormal.x);
  if (up.y < 0) up.negate();
  const at = new THREE.Vector2(faceC.x, faceC.y).addScaledVector(up, 0.06);

  return {
    body: merged,
    seam,
    hood,
    lens,
    lamp: { at, angle: Math.atan2(rakeNormal.y, rakeNormal.x) },
  };
}

/**
 * Where a ray along z from the given side first meets the meshes: the surface
 * point and its normal, for setting details flush on the handle.
 */
export function surfaceAt(meshes: THREE.Object3D[], x: number, y: number, side: 1 | -1) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, side * 5), new THREE.Vector3(0, 0, -side));
  const hit = ray.intersectObjects(meshes, false)[0];
  if (!hit) return null;
  const n = hit.face?.normal.clone() ?? new THREE.Vector3(0, 0, side);
  if (n.z * side < 0) n.negate();
  return { point: hit.point, normal: n };
}
