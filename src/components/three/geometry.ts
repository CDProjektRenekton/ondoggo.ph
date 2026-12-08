import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The leash is modelled from the side-on studio photos of both colourways
// (1080 px square, same framing) and checked against phone photos of a
// Strawberry Milk unit from all six sides. One scene unit is 100 px of the
// studio photo, roughly 3 cm. The drum centre is the origin; +x points to the
// flashlight end, +y up, +z out of the bowl (logo) side.
const ORIGIN = { x: 658, y: 613 };
export const toU = (px: number, py: number) =>
  new THREE.Vector2((px - ORIGIN.x) / 100, (ORIGIN.y - py) / 100);

export const DIM = {
  drumR: 1.72,
  // Seen from the front the unit is about 0.83 as wide as the drum is tall:
  // a 2 u red band with the bowl and the kibble cup ~0.44 u each.
  drumHalf: 0.98,
  lidR: 1.68,
  lidDepth: 0.44,
  lidWall: 0.06,
  kibbleR: 1.66,
  kibbleDepth: 0.44,
  capR: 0.72,
  capH: 0.32,
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Smooth closed outline through photo-traced points. */
function traced(pxPoints: [number, number][], samples = 360) {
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

/** Unit normals of a closed outline, pointing away from its interior. */
function outwardNormals(pts: THREE.Vector2[]) {
  const ccw = signedArea(pts) > 0;
  return pts.map((_, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const t = new THREE.Vector2().subVectors(b, a).normalize();
    return ccw ? new THREE.Vector2(t.y, -t.x) : new THREE.Vector2(-t.y, t.x);
  });
}

/** Move every point of a closed outline towards its interior by d. */
function inset(pts: THREE.Vector2[], d: number) {
  const n = outwardNormals(pts);
  return pts.map((p, i) => p.clone().addScaledVector(n[i], -d));
}

function taperZ(g: THREE.BufferGeometry, f: (x: number) => number) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) * f(pos.getX(i)));
}

/** Thumb lock: a wedge with a raised rear lip, traced from the studio photo. */
export function lockGeometry(pivot: THREE.Vector2) {
  const PX: [number, number][] = [
    [346, 393], [339, 378], [320, 368], [301, 365], [281, 373], [264, 389], [251, 407], [258, 414], [290, 405], [323, 402],
  ];
  const pts = traced(PX, 120).map((p) => p.sub(pivot));
  const shape = new THREE.Shape(inset(pts, 0.05));
  const depth = 0.86;
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.05,
    bevelSegments: 6,
    curveSegments: 1,
  });
  g.translate(0, 0, -depth / 2);
  // narrows to a rounded point at the rear, like a shield seen from above
  taperZ(g, (x) => 0.5 + 0.5 * smooth(-0.45, 0.15, x));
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
  { front = true, back = true, segments = 160 } = {},
) {
  const prof: THREE.Vector2[] = [];
  const arc = (cx: number, cy: number, a0: number, a1: number, n = 12) => {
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

/**
 * Bowl lid: a shallow cup whose closed face carries the logo and whose open
 * side twists onto the drum. z = 0 is the open rim, z = depth the logo face.
 */
export function lidShell(R: number, depth: number, wall: number, fillet = 0.13) {
  const prof: THREE.Vector2[] = [];
  prof.push(new THREE.Vector2(0.0001, depth - wall));
  prof.push(new THREE.Vector2(R - wall - 0.04, depth - wall));
  prof.push(new THREE.Vector2(R - wall, depth - wall - 0.04));
  prof.push(new THREE.Vector2(R - wall, 0.015));
  prof.push(new THREE.Vector2(R - wall + 0.015, 0));
  prof.push(new THREE.Vector2(R - 0.015, 0));
  prof.push(new THREE.Vector2(R, 0.015));
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R - fillet + Math.cos(a) * fillet, depth - fillet + Math.sin(a) * fillet));
  }
  // the flat logo face inside the fillet is a separate disc with its own UVs
  const g = new THREE.LatheGeometry(prof, 160);
  g.rotateX(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/**
 * One telescoping silicone wall of the bowl: a thin truncated cone with a
 * rolled lip. Base at z = 0, height along -z (away from the logo face).
 */
export function bowlRing(rBase: number, rTop: number, h: number, wall = 0.05, lip = 0.035) {
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(rBase - wall, 0),
    new THREE.Vector2(rBase, 0),
    new THREE.Vector2(rTop, h - lip),
  ];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    prof.push(new THREE.Vector2(rTop - lip + Math.cos(a) * lip, h - lip + Math.sin(a) * lip));
  }
  prof.push(new THREE.Vector2(rBase - wall, 0.0));
  const g = new THREE.LatheGeometry(prof, 128);
  g.rotateX(-Math.PI / 2); // height now runs along -z
  g.computeVertexNormals();
  return g;
}

/** Side wall of the frosted kibble cup, from the drum (z = 0) out to its face at z = -depth. */
export function kibbleWall(R: number, depth: number, fillet = 0.12) {
  const prof: THREE.Vector2[] = [new THREE.Vector2(R - 0.02, 0), new THREE.Vector2(R, 0.02), new THREE.Vector2(R, depth - fillet)];
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R - fillet + Math.cos(a) * fillet, depth - fillet + Math.sin(a) * fillet));
  }
  const g = new THREE.LatheGeometry(prof, 160);
  g.rotateX(-Math.PI / 2); // height along -z: the cup grows away from the drum
  g.computeVertexNormals();
  return g;
}

/** Kibble door outline: straight sides up from the hinge, rounded top corners. */
export function doorPath(w: number, h: number, r: number, path: THREE.Path = new THREE.Path()) {
  path.moveTo(-w / 2, 0);
  path.lineTo(w / 2, 0);
  path.lineTo(w / 2, h - r);
  path.absarc(w / 2 - r, h - r, r, 0, Math.PI / 2, false);
  path.lineTo(-w / 2 + r, h);
  path.absarc(-w / 2 + r, h - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-w / 2, 0);
  return path;
}

export const DOOR = { w: 2.44, h: 1.26, r: 0.6, hinge: -0.03 };

/** Face of the kibble cup with the door opening cut out. Faces -z. */
export function kibbleFace(R: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, R, 0, Math.PI * 2, false);
  s.holes.push(
    new THREE.Path(doorPath(DOOR.w, DOOR.h, DOOR.r).getPoints(24).map((p) => new THREE.Vector2(p.x, p.y + DOOR.hinge))),
  );
  const g = new THREE.ShapeGeometry(s, 96);
  g.rotateY(Math.PI); // face -z; the outline is symmetric so the mirror is harmless
  g.computeVertexNormals();
  return g;
}

/** The clear flip door: a panel with a raised border, hinge on y = 0, built facing -z. */
export function doorGeometry() {
  const panel = new THREE.ExtrudeGeometry(
    new THREE.Shape(doorPath(DOOR.w + 0.06, DOOR.h + 0.03, DOOR.r + 0.03).getPoints(24)),
    { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 24 },
  );
  const rim = new THREE.Shape(doorPath(DOOR.w + 0.06, DOOR.h + 0.03, DOOR.r + 0.03).getPoints(24));
  rim.holes.push(new THREE.Path(doorPath(DOOR.w - 0.1, DOOR.h - 0.05, DOOR.r - 0.05).getPoints(24).map((p) => new THREE.Vector2(p.x, p.y + 0.02))));
  const border = new THREE.ExtrudeGeometry(rim, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 24,
  });
  for (const g of [panel, border]) {
    // grow towards -z, out of the cup face (a turn, not a mirror, so winding holds)
    g.rotateY(Math.PI);
    g.computeVertexNormals();
  }
  return { panel, border };
}

/** Parabolic reflector cup for one LED, opening towards +x. */
export function reflectorGeometry(r: number, depth: number, r0 = 0.04) {
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    prof.push(new THREE.Vector2(r0 + (r - r0) * t, depth * t * t));
  }
  const g = new THREE.LatheGeometry(prof, 48);
  g.rotateZ(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/** Bag-dispenser cap: a short ribbed cylinder, rounded at the bottom edge. */
export function capGeometry(R: number, h: number) {
  const f = 0.07;
  const prof: THREE.Vector2[] = [new THREE.Vector2(R - f, -h / 2)];
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R - f + Math.cos(a) * f, -h / 2 + f + Math.sin(a) * f));
  }
  prof.push(new THREE.Vector2(R, h / 2 - 0.02));
  prof.push(new THREE.Vector2(R - 0.03, h / 2));
  prof.push(new THREE.Vector2(R - 0.1, h / 2));
  const g = new THREE.LatheGeometry(prof, 128);
  g.computeVertexNormals();
  return g;
}

/** Waste bag: a crumpled, flared tube hanging from the grip. Length 1 along -y. */
export function bagGeometry() {
  const prof: THREE.Vector2[] = [];
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const r = 0.12 + 0.42 * Math.pow(t, 0.9) + 0.03 * Math.sin(t * 8);
    prof.push(new THREE.Vector2(r, -t * 1.0));
  }
  prof.push(new THREE.Vector2(0.0001, -1.0));
  const g = new THREE.LatheGeometry(prof, 72);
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
 * Snap hook hardware, hanging along -y from the end of the cord:
 * D-ring (in the y–z plane), swivel barrel, shank and the J of the hook with
 * its spring gate (in the x–y plane).
 */
export function hookGeometry() {
  const tube = (pts: [number, number, number][], r: number, closed = false, segs = 64) =>
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), closed, "centripetal"),
      segs,
      r,
      14,
      closed,
    );
  // D-ring: flat bar on top, round below
  const dPts: [number, number, number][] = [];
  const top = -0.5;
  const half = 0.22;
  for (let i = 0; i <= 4; i++) dPts.push([0, top, half - (2 * half * i) / 4]);
  for (let i = 1; i < 14; i++) {
    const a = Math.PI + (i / 14) * Math.PI;
    dPts.push([0, top - 0.17 + Math.sin(a) * 0.24, Math.cos(a) * half]);
  }
  const dRing = tube(dPts, 0.04, true, 96);
  // swivel eye + barrel
  const eye = new THREE.TorusGeometry(0.085, 0.032, 12, 32);
  eye.translate(0, -0.98, 0);
  const barrel = new THREE.CylinderGeometry(0.075, 0.068, 0.2, 24);
  barrel.translate(0, -1.15, 0);
  const collar = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 24);
  collar.translate(0, -1.27, 0);
  // shank and J
  const j = tube(
    [
      [0, -1.27, 0],
      [0, -1.5, 0],
      [0, -1.78, 0],
      [0.03, -1.93, 0],
      [0.15, -2.0, 0],
      [0.27, -1.93, 0],
      [0.3, -1.8, 0],
      [0.29, -1.7, 0],
    ],
    0.05,
    false,
    80,
  );
  const gate = tube(
    [
      [0.04, -1.5, 0],
      [0.17, -1.6, 0],
      [0.28, -1.69, 0],
    ],
    0.022,
    false,
    16,
  );
  // the real hardware is chunky: scale it up round the top of the D-ring, which hangs under the end stop
  const parts = { dRing, eye, barrel, collar, j, gate };
  for (const g of Object.values(parts)) {
    g.translate(0, 0.5, 0);
    g.scale(1.25, 1.25, 1.25);
    g.translate(0, -0.62, 0);
  }
  return parts;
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
