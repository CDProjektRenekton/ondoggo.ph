"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { withGrain } from "./surface";

const BOX_PRINTS = ["/textures/box-top.jpg", "/textures/box-front.jpg", "/textures/box-inside.jpg"];
useTexture.preload(BOX_PRINTS);

// The official corrugated mailer: 10 × 7 × 4 in (dieline in the master folder),
// red board printed in white. One scene unit ≈ 3 cm, same as the leash.
export const BOX = {
  W: 8.47, // 10 in
  D: 5.93, // 7 in
  H: 3.39, // 4 in
  t: 0.09,
};

export type BoxChannels = {
  /** 0 = lid wide open, 1 = shut. */
  close: number;
  /** Tissue folded over the leash. */
  tissue: number;
  /** Order label pressed onto the lid. */
  label: number;
};

export const openBox = (): BoxChannels => ({ close: 0, tissue: 0, label: 0 });

const RED = "#bb342f";
const INSIDE = "#a92d29";
/** Distance between corrugation flutes, seen on cut edges. */
const FLUTE_PITCH = 0.2;

/**
 * Board panel with softly rounded folds. The four thin faces get UVs in world
 * units (u along the edge, v across the board) so the flute texture keeps its
 * scale on every panel; the two broad faces keep 0–1 UVs for the prints.
 */
function panel(w: number, h: number, d: number, radius: number) {
  const g = new RoundedBoxGeometry(w, h, d, 3, radius);
  const size = [w, h, d];
  const thin = size.indexOf(Math.min(w, h, d));
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z
  g.groups.forEach((grp, face) => {
    const axis = face >> 1;
    if (axis === thin) return;
    const long = [0, 1, 2].find((a) => a !== axis && a !== thin)!;
    for (let i = grp.start; i < grp.start + grp.count; i++) {
      const c = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      uv.setXY(i, c[long] / FLUTE_PITCH, c[thin] / size[thin] + 0.5);
    }
  });
  uv.needsUpdate = true;
  return g;
}

/** Cut edge of corrugated board: two liners with the fluted medium between. */
function fluteTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#4a2f18"; // shadow inside the flutes
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = "#c3925c";
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let x = 0; x <= 128; x += 2) {
    const y = 32 + Math.sin((x / 128) * Math.PI * 2) * 19;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = "#c99a66";
  ctx.fillRect(0, 0, 128, 9);
  ctx.fillRect(0, 55, 128, 9);
  // printed outer liner shows as a thin red line on the outside
  ctx.fillStyle = "#a8302b";
  ctx.fillRect(0, 0, 128, 3);
  ctx.fillRect(0, 61, 128, 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/**
 * Tissue sheet: soft billows plus a few sharp creases, like paper that has
 * been folded and pressed. Deterministic so every order looks the same.
 */
function tissuePlane(w: number, d: number, seed: number) {
  const g = new THREE.PlaneGeometry(w, d, 96, 56);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  let s = seed * 7919 + 13;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const creases = Array.from({ length: 7 }, () => ({
    a: rnd() * Math.PI,
    o: (rnd() - 0.5) * w * 0.8,
    k: 0.025 + rnd() * 0.035,
  }));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z =
      0.06 * Math.sin(x * 1.3 + seed) * Math.cos(y * 1.7 - seed) +
      0.025 * Math.sin(x * 3.7 - y * 2.9 + seed * 2);
    for (const c of creases) {
      const dist = x * Math.cos(c.a) + y * Math.sin(c.a) - c.o;
      z += c.k * Math.max(0, 1 - Math.abs(dist) * 5) * Math.sign(Math.sin(c.a * 9 + seed));
    }
    // edges drape a little lower than the middle
    const ex = Math.abs(x) / (w / 2);
    z -= 0.08 * Math.pow(ex, 4);
    pos.setZ(i, z);
  }
  g.computeVertexNormals();
  return g;
}

/** Dust flap on each side of the lid: a tapered tab that folds down inside the side wall. */
function earGeometry(len: number, h: number, thick: number) {
  const s = new THREE.Shape();
  // drawn in (z, -y): hinge along y = 0
  s.moveTo(0, 0);
  s.lineTo(len, 0);
  s.lineTo(len - 0.35, -h);
  s.quadraticCurveTo(len / 2, -h - 0.08, 0.5, -h);
  s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: thick * 0.3,
    bevelSize: thick * 0.3,
    bevelSegments: 2,
    curveSegments: 16,
  });
  // shape x → z, extrusion → x
  g.rotateY(-Math.PI / 2);
  g.translate(thick / 2, 0, 0);
  g.computeVertexNormals();
  return g;
}

function labelTexture(orderId: string) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 600;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fbf4ea";
  ctx.fillRect(0, 0, 1024, 600);
  ctx.fillStyle = "#761c29";
  ctx.fillRect(0, 0, 1024, 120);
  ctx.fillStyle = "#fbf4ea";
  ctx.font = "700 64px Arial, sans-serif";
  ctx.fillText("ondoggo", 48, 84);
  ctx.font = "600 34px Arial, sans-serif";
  ctx.fillText("PACKED WITH LOVE", 600, 80);
  ctx.fillStyle = "#2a0a10";
  ctx.font = "600 44px Arial, sans-serif";
  ctx.fillText("ORDER", 48, 220);
  ctx.font = "700 92px Arial, sans-serif";
  ctx.fillText(orderId, 48, 330);
  ctx.font = "500 40px Arial, sans-serif";
  ctx.fillText("thank woo, pawrent!", 48, 450);
  // barcode
  let x = 620;
  let s = 3;
  while (x < 980) {
    s = (s * 48271) % 2147483647;
    const w = 4 + (s % 9);
    ctx.fillRect(x, 400, w, 150);
    x += w + 4 + (s % 5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function MailerBox({ channels, orderId }: { channels: BoxChannels; orderId?: string }) {
  const [topTex, frontTex, insideTex] = useTexture(BOX_PRINTS);
  const { W, D, H, t } = BOX;

  const mats = useMemo(() => {
    for (const tex of [topTex, frontTex, insideTex]) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 16;
    }
    // the inside print reads correctly when the open lid faces the viewer
    insideTex.center.set(0.5, 0.5);
    insideTex.rotation = Math.PI;
    // uncoated kraft liner, printed: matte with paper fibre
    const paper = { freq: 70, amp: 0.05, rough: 0.12 };
    const board = withGrain(new THREE.MeshStandardMaterial({ color: RED, roughness: 0.84 }), paper);
    const inner = withGrain(new THREE.MeshStandardMaterial({ color: INSIDE, roughness: 0.9 }), paper);
    const flute = new THREE.MeshStandardMaterial({ map: fluteTexture(), roughness: 0.95 });
    const top = withGrain(new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.8 }), paper);
    const front = withGrain(new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.8 }), paper);
    const inside = withGrain(new THREE.MeshStandardMaterial({ map: insideTex, roughness: 0.86 }), paper);
    const tissue = withGrain(
      new THREE.MeshPhysicalMaterial({
        color: "#f9f2ea",
        roughness: 0.92,
        sheen: 0.6,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color("#ffffff"),
        side: THREE.DoubleSide,
      }),
      { freq: 40, amp: 0.12, rough: 0.1 },
    );
    return { board, inner, flute, top, front, inside, tissue };
  }, [topTex, frontTex, insideTex]);

  const geo = useMemo(() => {
    const r = t * 0.42;
    const tissueD = D / 2 + 0.25;
    const hinge = new THREE.CylinderGeometry(t * 0.55, t * 0.55, W - 0.04, 20, 1);
    hinge.rotateZ(Math.PI / 2);
    return {
      floor: panel(W, t, D, r),
      wall: panel(W, H, t, r),
      // the side walls are the board rolled over double, so their tops are a full round fold
      side: panel(t * 2, H, D - t * 2, t * 0.95),
      lid: panel(W, t, D, r),
      flap: panel(W - t * 4.6, H - 0.3, t * 0.8, t * 0.38),
      ear: earGeometry(D - 1.2, H - 0.55, t * 0.8),
      hinge,
      tissue: [tissuePlane(W - 0.4, tissueD, 1), tissuePlane(W - 0.4, tissueD, 4)],
      tissueD,
    };
  }, [W, D, H, t]);

  const label = useMemo(() => (orderId ? labelTexture(orderId) : null), [orderId]);

  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => {
        if (Array.isArray(g)) g.forEach((x) => x.dispose());
        else if (g instanceof THREE.BufferGeometry) g.dispose();
      });
      Object.values(mats).forEach((m) => {
        if (m.map && m.map instanceof THREE.CanvasTexture) m.map.dispose();
        m.dispose();
      });
    },
    [geo, mats],
  );
  useEffect(() => () => label?.dispose(), [label]);

  const lid = useRef<THREE.Group>(null);
  const flap = useRef<THREE.Group>(null);
  const ears = useRef<(THREE.Group | null)[]>([]);
  const tf = useRef<THREE.Group>(null);
  const tb = useRef<THREE.Group>(null);
  const lbl = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const c = channels;
    const S = THREE.MathUtils.smoothstep;
    if (lid.current) lid.current.rotation.x = -(1 - c.close) * 1.95;
    // tuck flap sits nearly in line with the open lid, then drops inside the front wall
    if (flap.current) flap.current.rotation.x = THREE.MathUtils.lerp(-1.3, 0, S(c.close, 0.3, 0.95));
    // dust flaps splay out while the lid is open and fold in just before it shuts
    const earFold = THREE.MathUtils.lerp(0.3, 0, S(c.close, 0.02, 0.4));
    ears.current.forEach((e, i) => {
      if (e) e.rotation.z = (i === 0 ? 1 : -1) * earFold;
    });
    // tissue stands up out of the box, then folds over: back sheet first
    // the back sheet stands nearly upright so its crinkles clear the open lid behind it
    if (tb.current) tb.current.rotation.x = THREE.MathUtils.lerp(-1.72, -0.03, S(c.tissue, 0, 0.6));
    if (tf.current) tf.current.rotation.x = THREE.MathUtils.lerp(1.92, 0.03, S(c.tissue, 0.4, 1));
    if (lbl.current) {
      lbl.current.visible = c.label > 0.01;
      const s = THREE.MathUtils.lerp(1.6, 1, c.label);
      lbl.current.scale.set(s, s, s);
      (lbl.current.material as THREE.MeshStandardMaterial).opacity = Math.min(1, c.label * 2);
    }
  });

  const m = mats;
  const earX = W / 2 - t * 2 - t * 0.45;

  // material order for every panel: +x, -x, +y, -y, +z, -z
  return (
    <group>
      {/* tray */}
      <mesh geometry={geo.floor} position={[0, t / 2, 0]} material={[m.board, m.board, m.inner, m.board, m.board, m.board]} receiveShadow />
      <mesh geometry={geo.wall} position={[0, H / 2, D / 2 - t / 2]} material={[m.flute, m.flute, m.flute, m.board, m.front, m.inner]} />
      <mesh geometry={geo.wall} position={[0, H / 2, -D / 2 + t / 2]} material={[m.flute, m.flute, m.board, m.board, m.inner, m.board]} />
      <mesh geometry={geo.side} position={[W / 2 - t, H / 2, 0]} material={[m.board, m.inner, m.board, m.board, m.flute, m.flute]} />
      <mesh geometry={geo.side} position={[-W / 2 + t, H / 2, 0]} material={[m.inner, m.board, m.board, m.board, m.flute, m.flute]} />
      {/* rounded fold where the back wall turns into the lid */}
      <mesh geometry={geo.hinge} position={[0, H - t * 0.1, -D / 2 + t / 2]} material={m.board} />

      {/* tissue, hinged on the front and back inner edges */}
      <group ref={tf} position={[0, H - 0.08, D / 2 - t - 0.02]}>
        <mesh geometry={geo.tissue[0]} material={m.tissue} position={[0, 0, -geo.tissueD / 2]} rotation={[-Math.PI / 2, 0, 0]} />
      </group>
      <group ref={tb} position={[0, H - 0.14, -D / 2 + t + 0.02]}>
        <mesh geometry={geo.tissue[1]} material={m.tissue} position={[0, 0, geo.tissueD / 2]} rotation={[-Math.PI / 2, 0, 0]} />
      </group>

      {/* lid, hinged along the back top edge */}
      <group ref={lid} position={[0, H, -D / 2]}>
        <mesh geometry={geo.lid} position={[0, t / 2, D / 2]} material={[m.flute, m.flute, m.top, m.inside, m.board, m.board]} />
        <mesh ref={lbl} position={[W * 0.22, t + 0.01, D * 0.68]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <planeGeometry args={[2.6, 1.52]} />
          <meshStandardMaterial map={label ?? undefined} transparent roughness={0.6} color={label ? "#ffffff" : "#fbf4ea"} />
        </mesh>
        {/* dust flaps */}
        {[1, -1].map((side, i) => (
          <group
            key={side}
            ref={(g) => {
              ears.current[i] = g;
            }}
            position={[side * earX, 0, 0.45]}
          >
            <mesh geometry={geo.ear} material={m.inner} />
          </group>
        ))}
        {/* tuck flap, folds down inside the front wall */}
        <group ref={flap} position={[0, 0, D - t * 1.6]}>
          <mesh geometry={geo.flap} position={[0, -(H - 0.3) / 2, 0]} material={[m.flute, m.flute, m.board, m.flute, m.inner, m.board]} />
        </group>
      </group>
    </group>
  );
}
