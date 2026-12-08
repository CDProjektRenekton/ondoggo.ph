"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";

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
const KRAFT = "#b8865a";
const INSIDE = "#a92d29";

function crinkledPlane(w: number, d: number, seed: number) {
  const g = new THREE.PlaneGeometry(w, d, 40, 24);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z =
      0.05 * Math.sin(x * 3.1 + seed) * Math.cos(y * 2.3 - seed) +
      0.03 * Math.sin(x * 7.7 - y * 5.3 + seed * 2) +
      0.02 * Math.sin(y * 11 + x * 2);
    pos.setZ(i, z);
  }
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

  const mats = useMemo(() => {
    for (const t of [topTex, frontTex, insideTex]) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
    }
    // the inside print reads correctly when the open lid faces the viewer
    insideTex.center.set(0.5, 0.5);
    insideTex.rotation = Math.PI;
    const board = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.88 });
    const inner = new THREE.MeshStandardMaterial({ color: INSIDE, roughness: 0.92 });
    const kraft = new THREE.MeshStandardMaterial({ color: KRAFT, roughness: 0.95 });
    const top = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.85 });
    const front = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.85 });
    const inside = new THREE.MeshStandardMaterial({ map: insideTex, roughness: 0.9 });
    const tissue = new THREE.MeshStandardMaterial({ color: "#f8f2ec", roughness: 0.95, side: THREE.DoubleSide });
    return { board, inner, kraft, top, front, inside, tissue };
  }, [topTex, frontTex, insideTex]);

  const label = useMemo(() => (orderId ? labelTexture(orderId) : null), [orderId]);
  const tissueGeo = useMemo(() => [crinkledPlane(BOX.W - 0.4, BOX.D / 2 + 0.25, 1), crinkledPlane(BOX.W - 0.4, BOX.D / 2 + 0.25, 4)], []);

  const lid = useRef<THREE.Group>(null);
  const flap = useRef<THREE.Group>(null);
  const tf = useRef<THREE.Group>(null);
  const tb = useRef<THREE.Group>(null);
  const lbl = useRef<THREE.Mesh>(null);

  const { W, D, H, t } = BOX;

  useFrame(() => {
    const c = channels;
    const S = THREE.MathUtils.smoothstep;
    if (lid.current) lid.current.rotation.x = -(1 - c.close) * 1.95;
    // tuck flap sits nearly in line with the open lid, then drops inside the front wall
    if (flap.current) flap.current.rotation.x = THREE.MathUtils.lerp(-1.3, 0, S(c.close, 0.3, 0.95));
    // tissue stands up out of the box, then folds over: back sheet first
    if (tb.current) tb.current.rotation.x = THREE.MathUtils.lerp(-1.92, -0.03, S(c.tissue, 0, 0.6));
    if (tf.current) tf.current.rotation.x = THREE.MathUtils.lerp(1.92, 0.03, S(c.tissue, 0.4, 1));
    if (lbl.current) {
      lbl.current.visible = c.label > 0.01;
      const s = THREE.MathUtils.lerp(1.6, 1, c.label);
      lbl.current.scale.set(s, s, s);
      (lbl.current.material as THREE.MeshStandardMaterial).opacity = Math.min(1, c.label * 2);
    }
  });

  // BoxGeometry material order: +x, -x, +y, -y, +z, -z
  return (
    <group>
      {/* tray */}
      <mesh position={[0, t / 2, 0]} material={[mats.kraft, mats.kraft, mats.inner, mats.board, mats.kraft, mats.kraft]}>
        <boxGeometry args={[W, t, D]} />
      </mesh>
      <mesh position={[0, H / 2, D / 2 - t / 2]} material={[mats.kraft, mats.kraft, mats.kraft, mats.kraft, mats.front, mats.inner]}>
        <boxGeometry args={[W, H, t]} />
      </mesh>
      <mesh position={[0, H / 2, -D / 2 + t / 2]} material={[mats.kraft, mats.kraft, mats.kraft, mats.kraft, mats.inner, mats.board]}>
        <boxGeometry args={[W, H, t]} />
      </mesh>
      {/* side walls are double thickness on a mailer */}
      <mesh position={[W / 2 - t, H / 2, 0]} material={[mats.board, mats.inner, mats.kraft, mats.kraft, mats.kraft, mats.kraft]}>
        <boxGeometry args={[t * 2, H, D - t * 2]} />
      </mesh>
      <mesh position={[-W / 2 + t, H / 2, 0]} material={[mats.inner, mats.board, mats.kraft, mats.kraft, mats.kraft, mats.kraft]}>
        <boxGeometry args={[t * 2, H, D - t * 2]} />
      </mesh>

      {/* tissue, hinged on the front and back inner edges */}
      <group ref={tf} position={[0, H - 0.08, D / 2 - t - 0.02]}>
        <mesh geometry={tissueGeo[0]} material={mats.tissue} position={[0, 0, -(D / 2 + 0.25) / 2]} rotation={[-Math.PI / 2, 0, 0]} />
      </group>
      <group ref={tb} position={[0, H - 0.14, -D / 2 + t + 0.02]}>
        <mesh geometry={tissueGeo[1]} material={mats.tissue} position={[0, 0, (D / 2 + 0.25) / 2]} rotation={[-Math.PI / 2, 0, 0]} />
      </group>

      {/* lid, hinged along the back top edge */}
      <group ref={lid} position={[0, H, -D / 2]}>
        <mesh position={[0, t / 2, D / 2]} material={[mats.kraft, mats.kraft, mats.top, mats.inside, mats.kraft, mats.kraft]}>
          <boxGeometry args={[W, t, D]} />
        </mesh>
        <mesh ref={lbl} position={[W * 0.22, t + 0.01, D * 0.68]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <planeGeometry args={[2.6, 1.52]} />
          <meshStandardMaterial map={label ?? undefined} transparent roughness={0.6} color={label ? "#ffffff" : "#fbf4ea"} />
        </mesh>
        {/* tuck flap, folds down inside the front wall */}
        <group ref={flap} position={[0, 0, D - t * 1.6]}>
          <mesh position={[0, -(H - 0.25) / 2, 0]} material={[mats.kraft, mats.kraft, mats.kraft, mats.kraft, mats.inner, mats.board]}>
            <boxGeometry args={[W - t * 4.5, H - 0.25, t * 0.8]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
