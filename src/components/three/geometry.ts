import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The leash is modelled from the side-on studio photo of the Blueberry Cream
// unit (1080 px square) and the user-manual line drawing. One scene unit is
// 100 px of that photo, roughly 3 cm. The drum centre is the origin; +x points
// to the flashlight end, +y up, +z out of the bowl (logo) side.
const ORIGIN = { x: 658, y: 613 };
export const toU = (px: number, py: number) =>
  new THREE.Vector2((px - ORIGIN.x) / 100, (ORIGIN.y - py) / 100);

export const DIM = {
  drumR: 1.72,
  drumHalf: 0.78,
  lidR: 1.69,
  lidHalf: 0.085,
  handleDepth: 0.72,
  handleBevel: 0.24,
  handleBevelSize: 0.18,
  kibbleDepth: 0.42,
  capR: 0.6,
  capH: 0.26,
};

/** Smooth closed outline through photo-traced points. */
function traced(pxPoints: [number, number][], samples = 260) {
  const pts = pxPoints.map(([x, y]) => {
    const v = toU(x, y);
    return new THREE.Vector3(v.x, v.y, 0);
  });
  const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal", 0.5);
  return curve.getSpacedPoints(samples).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y));
}

function signedArea(pts: THREE.Vector2[]) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

/** Move every point of a closed outline towards its interior by d. */
function inset(pts: THREE.Vector2[], d: number) {
  const ccw = signedArea(pts) > 0;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const t = new THREE.Vector2().subVectors(b, a).normalize();
    // left normal of the travel direction points inward on a CCW outline
    const n = ccw ? new THREE.Vector2(-t.y, t.x) : new THREE.Vector2(t.y, -t.x);
    return p.clone().addScaledVector(n, d);
  });
}

// Handle: the top bar that carries the flashlight plus the pistol grip.
// Traced clockwise on screen from the rear-top corner under the lock button.
const HANDLE_PX: [number, number][] = [
  [300, 392],
  [330, 370], [380, 352], [450, 340], [540, 333], [630, 330], [710, 333], [765, 342], [795, 356],
  [808, 385], [811, 420], [803, 455], [786, 473],
  [740, 490], [680, 512], [620, 506], [575, 482],
  [530, 464], [480, 463], [440, 475], [410, 500], [388, 545], [373, 600], [364, 660], [359, 715], [354, 748], [346, 768],
  [320, 776], [280, 778], [240, 776], [218, 770],
  [211, 752], [210, 718], [218, 660], [233, 598], [250, 532], [266, 472], [282, 427],
];

export function handleGeometry() {
  const outline = inset(traced(HANDLE_PX), DIM.handleBevelSize);
  const shape = new THREE.Shape(outline);
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: DIM.handleDepth,
    bevelEnabled: true,
    bevelThickness: DIM.handleBevel,
    bevelSize: DIM.handleBevelSize,
    bevelSegments: 10,
    curveSegments: 1,
    steps: 1,
  });
  g.translate(0, 0, -DIM.handleDepth / 2);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-4);
  g.computeVertexNormals();
  return g;
}

/**
 * A disc or drum with filleted edges, built on the lathe and laid along z.
 * Profile runs from the back face (z = -half) to the front face (z = +half).
 */
export function roundedDisc(
  R: number,
  half: number,
  fillet: number,
  { front = true, back = true, segments = 128 } = {},
) {
  const prof: THREE.Vector2[] = [];
  const arc = (cx: number, cy: number, a0: number, a1: number, n = 10) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      prof.push(new THREE.Vector2(cx + Math.cos(a) * fillet, cy + Math.sin(a) * fillet));
    }
  };
  // lathe uses (radius, height); height becomes z after rotation
  if (back) prof.push(new THREE.Vector2(0.0001, -half));
  prof.push(new THREE.Vector2(R - fillet, -half));
  arc(R - fillet, -half + fillet, -Math.PI / 2, 0);
  arc(R - fillet, half - fillet, 0, Math.PI / 2);
  if (front) prof.push(new THREE.Vector2(0.0001, half));
  const g = new THREE.LatheGeometry(prof, segments);
  // LatheGeometry spins around y; rotating +90° about x sends +height to +z.
  g.rotateX(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/** Thin truncated cone, open both ends: one silicone ring of the bowl. */
export function bowlRing(r0: number, r1: number, h: number, wall = 0.045) {
  const prof = [
    new THREE.Vector2(r0 - wall, 0),
    new THREE.Vector2(r0, 0),
    new THREE.Vector2(r1, h),
    new THREE.Vector2(r1 + 0.02, h + 0.02),
    new THREE.Vector2(r1 - wall, h + 0.02),
    new THREE.Vector2(r0 - wall, 0.0),
  ];
  const g = new THREE.LatheGeometry(prof, 96);
  g.rotateX(-Math.PI / 2); // height now runs along -z (away from the logo face)
  g.computeVertexNormals();
  return g;
}

/** Translucent kibble cup on the back of the drum, open towards the drum. */
export function kibbleCup(R: number, depth: number) {
  const f = 0.1;
  const prof: THREE.Vector2[] = [];
  prof.push(new THREE.Vector2(R, 0));
  prof.push(new THREE.Vector2(R, depth - f));
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R - f + Math.cos(a) * f, depth - f + Math.sin(a) * f));
  }
  prof.push(new THREE.Vector2(0.0001, depth));
  const g = new THREE.LatheGeometry(prof, 96);
  g.rotateX(-Math.PI / 2); // height along -z: cup grows away from the drum
  g.computeVertexNormals();
  return g;
}

/** Circle segment above a chord: the kibble flip lid. Hinge sits on y = 0. */
export function flipLidGeometry(R: number, chordY: number, thickness = 0.035) {
  const s = new THREE.Shape();
  const a0 = Math.asin(chordY / R);
  const a1 = Math.PI - a0;
  s.moveTo(Math.cos(a0) * R, 0);
  s.absarc(0, -chordY, R, a0, a1, false);
  s.lineTo(Math.cos(a0) * R, 0);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 64,
  });
  return g;
}

/** Waste bag: a crumpled, flared tube hanging from the grip. Length 1 along -y. */
export function bagGeometry() {
  const prof: THREE.Vector2[] = [];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const r = 0.12 + 0.42 * Math.pow(t, 0.9) + 0.03 * Math.sin(t * 8);
    prof.push(new THREE.Vector2(r, -t * 1.0));
  }
  prof.push(new THREE.Vector2(0.0001, -1.0));
  const g = new THREE.LatheGeometry(prof, 64);
  // deterministic crumple: soft folds, flattened like a pulled bag
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const depth = Math.min(1, -y * 1.4);
    const k = 1 + 0.1 * Math.sin(ang * 4 + y * 5) * depth + 0.04 * Math.sin(ang * 9 - y * 11) * depth;
    pos.setXYZ(i, x * k, y + 0.05 * Math.sin(ang * 3) * depth, z * k * 0.55);
  }
  g.computeVertexNormals();
  return g;
}

/** Kibble piece: a small lumpy disc. */
export function kibbleGeometry() {
  const g = new THREE.CylinderGeometry(0.1, 0.11, 0.07, 14, 1);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.12 * Math.sin(a * 3);
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Flat webbing that follows a curve. Positions are rewritten in place each
 * frame the cord moves, so the geometry is allocated once.
 */
export class Ribbon {
  geometry: THREE.BufferGeometry;
  private segs: number;
  private pos: Float32Array;
  constructor(segs = 64, private width = 0.2, private thick = 0.035) {
    this.segs = segs;
    const verts = (segs + 1) * 4;
    this.pos = new Float32Array(verts * 3);
    const uv = new Float32Array(verts * 2);
    const index: number[] = [];
    for (let i = 0; i <= segs; i++) {
      for (let k = 0; k < 4; k++) {
        uv[(i * 4 + k) * 2] = i / segs;
        uv[(i * 4 + k) * 2 + 1] = k === 0 || k === 3 ? 0 : 1;
      }
      if (i < segs) {
        const a = i * 4;
        const b = (i + 1) * 4;
        // four faces of the strip: top, side, bottom, side
        for (let k = 0; k < 4; k++) {
          const k1 = (k + 1) % 4;
          index.push(a + k, b + k, b + k1, a + k, b + k1, a + k1);
        }
      }
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    this.geometry.setIndex(index);
  }
  private T = new THREE.Vector3();
  private S = new THREE.Vector3();
  private U = new THREE.Vector3();
  private P = new THREE.Vector3();
  update(curve: THREE.Curve<THREE.Vector3>) {
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= this.segs; i++) {
      const t = i / this.segs;
      curve.getPointAt(t, this.P);
      curve.getTangentAt(t, this.T);
      this.S.crossVectors(this.T, up);
      if (this.S.lengthSq() < 1e-6) this.S.set(0, 0, 1);
      this.S.normalize();
      this.U.crossVectors(this.S, this.T).normalize();
      const w = this.width / 2;
      const h = this.thick / 2;
      const corners = [
        [w, h],
        [-w, h],
        [-w, -h],
        [w, -h],
      ];
      for (let k = 0; k < 4; k++) {
        const [cw, ch] = corners[k];
        const o = (i * 4 + k) * 3;
        this.pos[o] = this.P.x + this.S.x * cw + this.U.x * ch;
        this.pos[o + 1] = this.P.y + this.S.y * cw + this.U.y * ch;
        this.pos[o + 2] = this.P.z + this.S.z * cw + this.U.z * ch;
      }
    }
    const attr = this.geometry.getAttribute("position") as THREE.BufferAttribute;
    attr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
  }
}
