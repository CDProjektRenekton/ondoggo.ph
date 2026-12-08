"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import {
  DIM,
  DOOR,
  Ribbon,
  bagGeometry,
  bowlRing,
  capGeometry,
  doorGeometry,
  hookGeometry,
  kibbleFace,
  kibbleGeometry,
  kibbleWall,
  lidShell,
  lockGeometry,
  reflectorGeometry,
  roundedDisc,
  toU,
} from "./geometry";
import { buildHandle, surfaceAt } from "./handle";
import { capBottom, glow, knurl, lidBump, logoDecal, webbing } from "./textures";
import { withGrain } from "./surface";
import { PALETTES, lerp, mixColor } from "./palette";
import type { LeashChannels, Pose } from "./leash-state";
import { useFlavor } from "@/lib/store";
import type { FlavorId } from "@/lib/catalog";
import { Beam } from "./Beam";

type Props = {
  channels: LeashChannels;
  /** Pose of the whole product, read every frame. */
  pose?: Pose;
  /** Added on top of `pose`, for entrance moves that must not fight a scroll timeline. */
  offset?: Pose;
  /** Force a colourway instead of following the visitor's choice. */
  flavor?: FlavorId;
  /** How far the product leans towards the pointer; read every frame. */
  tilt?: { amount: number };
  /** Draw the flashlight beam cone. */
  beam?: boolean;
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Points traced from the studio photo, in scene units.
const P = {
  exit: toU(800, 492),
  hookTop: toU(856, 515),
  lock: toU(300, 372),
  switch: toU(262, 466),
  cap: toU(272, 776),
  strutA: new THREE.Vector2(-3.13, -1.62),
  strutB: new THREE.Vector2(-1.16, -1.28),
  /** Battery-door latch, just in front of the pad on top of the bar. */
  latch: -0.0,
};

/** Moulded screw holes, same on both halves: front of the bar, rear corner, web. */
const HOLES = [toU(677, 392), toU(340, 474), toU(475, 492)];
const STRUT_HOLE = toU(362, 768);
const STRUT = { h: 0.26, w: 0.46 };

/** LED positions on the nose as (z, y) offsets: two on top, one below. */
const LEDS: [number, number][] = [
  [0.19, 0.1],
  [-0.19, 0.1],
  [0, -0.2],
];

const LID_T = DIM.lidDepth;
/** Inside floor of the bowl lid, where the folded silicone sits. */
const FLOOR_Z = DIM.lidDepth - DIM.lidWall - 0.006;
const RING_H = 0.36;
const RINGS: [number, number][] = [
  [1.3, 1.39],
  [1.39, 1.47],
  [1.47, 1.55],
];

const KIBBLE_PILE = (() => {
  // deterministic pile in the lower half of the cup
  const out: [number, number, number, number][] = [];
  let s = 11;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 60; i++) {
    const a = Math.PI * (1.05 + r() * 0.9);
    const d = 0.25 + Math.sqrt(r()) * 1.2;
    const y = Math.sin(a) * d * 0.9 - 0.1;
    if (y > -0.05) continue;
    out.push([Math.cos(a) * d, y, -0.08 - r() * 0.28, r() * Math.PI]);
  }
  return out;
})();

const SPILL_Z = -DIM.kibbleDepth - 0.06;
const SPILL = [
  { p: [0.2, 0.35, SPILL_Z], v: [0.6, 2.6, -1.8] },
  { p: [-0.3, 0.4, SPILL_Z], v: [-0.7, 2.9, -1.5] },
  { p: [0.0, 0.5, SPILL_Z], v: [0.1, 3.2, -2.2] },
  { p: [0.5, 0.3, SPILL_Z], v: [1.1, 2.2, -1.2] },
  { p: [-0.6, 0.3, SPILL_Z], v: [-1.2, 2.4, -1.9] },
  { p: [0.25, 0.45, SPILL_Z], v: [0.4, 3.6, -1.0] },
] as const;

function disposeAll(v: unknown) {
  if (v instanceof THREE.BufferGeometry || v instanceof THREE.Material) v.dispose();
  else if (v instanceof Ribbon) v.geometry.dispose();
  else if (Array.isArray(v)) v.forEach(disposeAll);
  else if (v && typeof v === "object" && !(v instanceof THREE.Texture)) Object.values(v).forEach(disposeAll);
}

export function Leash({ channels, pose, offset, flavor, tilt, beam = true }: Props) {
  const storeFlavor = useFlavor((s) => s.flavor);
  const target = (flavor ?? storeFlavor) === "strawberry-milk" ? 1 : 0;
  const mix = useRef(target);

  const geo = useMemo(() => {
    const drumSeam = new THREE.CylinderGeometry(DIM.drumR + 0.003, DIM.drumR + 0.003, 0.014, 160, 1, true);
    drumSeam.rotateX(Math.PI / 2);
    const floor = new THREE.CircleGeometry(1.33, 96);
    floor.rotateY(Math.PI); // faces the open side of the lid
    // black bezel round the LEDs, with a hole for each reflector
    const bezelShape = new THREE.Shape();
    bezelShape.absarc(0, 0, 0.4, 0, Math.PI * 2, false);
    for (const [z, y] of LEDS) {
      const h = new THREE.Path();
      h.absarc(-z, y, 0.15, 0, Math.PI * 2, true);
      bezelShape.holes.push(h);
    }
    const bezel = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 48,
    });
    bezel.rotateY(Math.PI / 2); // extrusion now runs along +x, shape x along -z
    bezel.translate(-0.105, 0, 0);
    const ledRim = new THREE.TorusGeometry(0.155, 0.012, 8, 48);
    ledRim.rotateY(Math.PI / 2);
    const handle = buildHandle();
    // set the screw holes and the latch flush on the moulding
    const probeMat = new THREE.MeshBasicMaterial();
    const probes = [new THREE.Mesh(handle.body, [probeMat, probeMat])];
    const up = new THREE.Vector3(0, 1, 0);
    const holes: { p: THREE.Vector3; q: THREE.Quaternion }[] = [];
    for (const h of HOLES) {
      for (const side of [1, -1] as const) {
        const hit = surfaceAt(probes, h.x, h.y, side);
        if (!hit) continue;
        holes.push({
          p: hit.point.clone().addScaledVector(hit.normal, 0.002),
          q: new THREE.Quaternion().setFromUnitVectors(up, hit.normal),
        });
      }
    }
    const latchRay = new THREE.Raycaster(new THREE.Vector3(P.latch, 5, 0), new THREE.Vector3(0, -1, 0));
    const latchY = latchRay.intersectObject(probes[0], false)[0]?.point.y ?? 2.8;
    probeMat.dispose();
    return {
      handle: handle.body,
      hood: handle.hood,
      lens: handle.lens,
      lamp: handle.lamp,
      holes,
      latchY,
      seam: handle.seam,
      drumSeam,
      lock: lockGeometry(P.lock),
      drum: roundedDisc(DIM.drumR, DIM.drumHalf, 0.11),
      lid: lidShell(DIM.lidR, LID_T, DIM.lidWall),
      lidFace: new THREE.CircleGeometry(DIM.lidR - 0.13, 160),
      floor,
      ring: RINGS.map(([a, b]) => bowlRing(a, b, RING_H)),
      cupWall: kibbleWall(DIM.kibbleR, DIM.kibbleDepth),
      cupFace: kibbleFace(DIM.kibbleR - 0.12),
      door: doorGeometry(),
      bezel,
      reflector: reflectorGeometry(0.15, 0.04),
      ledRim,
      kibble: kibbleGeometry(),
      bag: bagGeometry(),
      cap: capGeometry(DIM.capR, DIM.capH),
      capFace: new THREE.CircleGeometry(DIM.capR - 0.07, 64),
      hook: hookGeometry(),
      ribbon: new Ribbon(64, 0.4, 0.04),
    };
  }, []);

  const mat = useMemo(() => {
    const p = PALETTES["blueberry-cream"];
    // moulded ABS: satin base, thin clear coat, fine orange-peel grain
    const body = withGrain(
      new THREE.MeshPhysicalMaterial({
        color: p.body,
        roughness: p.bodyRough,
        clearcoat: p.bodyCoat,
        clearcoatRoughness: 0.2,
      }),
      { freq: 30, amp: 0.07, rough: 0.2 },
    );
    const pad = withGrain(
      new THREE.MeshPhysicalMaterial({
        color: p.pad,
        roughness: 0.74,
        sheen: 0.4,
        sheenRoughness: 0.6,
        sheenColor: new THREE.Color("#5a5a62"),
      }),
      { freq: 46, amp: 0.3, rough: 0.35 },
    );
    const lock = withGrain(
      new THREE.MeshPhysicalMaterial({ color: p.lock, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
      { freq: 30, amp: 0.07, rough: 0.2 },
    );
    const trim = withGrain(new THREE.MeshPhysicalMaterial({ color: p.trim, roughness: 0.5, clearcoat: 0.2 }), {
      freq: 30,
      amp: 0.08,
    });
    const seam = new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.42, depthWrite: false });
    const hole = new THREE.MeshStandardMaterial({ color: "#070708", roughness: 0.7 });
    const lidOpts = {
      color: p.lid,
      roughness: 0.6,
      sheen: 0.35,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color("#ffffff"),
    };
    const lid = withGrain(new THREE.MeshPhysicalMaterial(lidOpts), { freq: 20, amp: 0.06, rough: 0.2 });
    const lidFace = withGrain(new THREE.MeshPhysicalMaterial({ ...lidOpts, bumpMap: lidBump(), bumpScale: 2.2 }), {
      freq: 20,
      amp: 0.06,
      rough: 0.2,
    });
    const logo = new THREE.MeshStandardMaterial({
      color: p.logo,
      map: logoDecal(),
      transparent: true,
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      depthWrite: false,
    });
    const silicone = withGrain(
      new THREE.MeshPhysicalMaterial({
        color: p.silicone,
        roughness: 0.4,
        sheen: 0.5,
        sheenRoughness: 0.4,
        sheenColor: new THREE.Color("#ffd6d6"),
      }),
      { freq: 16, amp: 0.05 },
    );
    const cap = new THREE.MeshPhysicalMaterial({ color: p.lock, roughness: 0.5, bumpMap: knurl(), bumpScale: 1.2 });
    const capFace = withGrain(
      new THREE.MeshPhysicalMaterial({ color: p.lock, roughness: 0.62, map: capBottom(), bumpMap: capBottom(), bumpScale: 3 }),
      { freq: 40, amp: 0.12 },
    );
    // clear lamp housing; its thick edges pick up a warm tint
    const housing = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      roughness: 0.04,
      metalness: 0,
      transmission: 1,
      thickness: 0.12,
      ior: 1.49,
      attenuationColor: new THREE.Color(p.lens),
      attenuationDistance: 0.45,
      specularIntensity: 1,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
    });
    const led = new THREE.MeshStandardMaterial({
      color: "#fbf6e8",
      emissive: new THREE.Color("#fff1d6"),
      emissiveIntensity: 0,
      roughness: 0.15,
    });
    const chrome = new THREE.MeshStandardMaterial({ color: "#eceef0", metalness: 1, roughness: 0.12, side: THREE.DoubleSide });
    const hook = new THREE.MeshPhysicalMaterial({
      color: p.hook,
      metalness: 1,
      roughness: p.hookRough,
      clearcoat: 0.4,
      clearcoatRoughness: 0.2,
    });
    // frosted kibble cup: light passes, but blurred
    const cup = withGrain(
      new THREE.MeshPhysicalMaterial({
        color: p.cup,
        roughness: 0.5,
        transmission: 0.72,
        thickness: 0.3,
        ior: 1.47,
        side: THREE.DoubleSide,
      }),
      { freq: 36, amp: 0.02 },
    );
    const door = new THREE.MeshPhysicalMaterial({
      color: p.cup,
      roughness: 0.3,
      transmission: 0.85,
      thickness: 0.06,
      ior: 1.47,
      side: THREE.DoubleSide,
    });
    const kib = withGrain(new THREE.MeshStandardMaterial({ color: "#7c4a22", roughness: 0.85 }), { freq: 60, amp: 0.4 });
    const web = webbing();
    const cord = new THREE.MeshStandardMaterial({ map: web, roughness: 0.72 });
    const bag = new THREE.MeshPhysicalMaterial({
      color: "#0e0e10",
      roughness: 0.35,
      clearcoat: 0.6,
      side: THREE.DoubleSide,
    });
    return {
      body,
      pad,
      lock,
      trim,
      seam,
      hole,
      lid,
      lidFace,
      logo,
      silicone,
      cap,
      capFace,
      housing,
      led,
      chrome,
      hook,
      cup,
      door,
      kib,
      cord,
      web,
      bag,
    };
  }, []);

  // apply the palette for the current mix
  const applyPalette = (t: number) => {
    const a = PALETTES["blueberry-cream"];
    const b = PALETTES["strawberry-milk"];
    mixColor(mat.body.color, a.body, b.body, t);
    mat.body.roughness = lerp(a.bodyRough, b.bodyRough, t);
    mat.body.clearcoat = lerp(a.bodyCoat, b.bodyCoat, t);
    mixColor(mat.pad.color, a.pad, b.pad, t);
    mixColor(mat.lock.color, a.lock, b.lock, t);
    mixColor(mat.cap.color, a.lock, b.lock, t);
    mixColor(mat.capFace.color, a.lock, b.lock, t);
    mixColor(mat.trim.color, a.trim, b.trim, t);
    mixColor(mat.lid.color, a.lid, b.lid, t);
    mixColor(mat.lidFace.color, a.lid, b.lid, t);
    mixColor(mat.logo.color, a.logo, b.logo, t);
    mixColor(mat.silicone.color, a.silicone, b.silicone, t);
    mixColor(mat.housing.attenuationColor, a.lens, b.lens, t);
    mixColor(mat.cup.color, a.cup, b.cup, t);
    mixColor(mat.door.color, a.cup, b.cup, t);
    mixColor(mat.hook.color, a.hook, b.hook, t);
    mat.hook.roughness = lerp(a.hookRough, b.hookRough, t);
  };

  useEffect(() => {
    applyPalette(mix.current);
    return () => {
      disposeAll(geo);
      disposeAll(mat);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const root = useRef<THREE.Group>(null);
  const lean = useRef<THREE.Group>(null);
  const lock = useRef<THREE.Group>(null);
  const hook = useRef<THREE.Group>(null);
  const bowlTravel = useRef<THREE.Group>(null);
  const bowlTwist = useRef<THREE.Group>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const floor = useRef<THREE.Mesh>(null);
  const kLid = useRef<THREE.Group>(null);
  const spill = useRef<(THREE.Mesh | null)[]>([]);
  const cap = useRef<THREE.Group>(null);
  const bag = useRef<THREE.Group>(null);
  const glowRef = useRef<THREE.Sprite>(null);
  const pile = useRef<THREE.InstancedMesh>(null);
  const beamRef = useRef<{ setIntensity: (n: number) => void }>(null);

  // kibble pile instances
  useEffect(() => {
    const m = pile.current;
    if (!m) return;
    const o = new THREE.Object3D();
    KIBBLE_PILE.forEach(([x, y, z, r], i) => {
      o.position.set(x, y, z);
      o.rotation.set(r, r * 1.7, r * 0.6);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, []);

  const curve = useMemo(() => new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]), []);
  const lastCord = useRef(-1);

  useFrame((state, dt) => {
    const c = channels;
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 7);

    // colourway
    if (Math.abs(mix.current - target) > 1e-4) {
      mix.current += (target - mix.current) * k;
      if (Math.abs(mix.current - target) < 1e-3) mix.current = target;
      applyPalette(mix.current);
    }

    // pose
    if (root.current && pose) {
      const o = offset;
      root.current.position.set(pose.x + (o?.x ?? 0), pose.y + (o?.y ?? 0), pose.z + (o?.z ?? 0));
      root.current.rotation.set(pose.rx + (o?.rx ?? 0), pose.ry + (o?.ry ?? 0), pose.rz + (o?.rz ?? 0));
      root.current.scale.setScalar(Math.max(0.001, pose.s + (o ? o.s - 1 : 0)));
    }
    if (lean.current) {
      const amt = tilt?.amount ?? 0;
      const tx = state.pointer.x * 0.24 * amt;
      const ty = -state.pointer.y * 0.1 * amt;
      lean.current.rotation.y += (tx - lean.current.rotation.y) * k * 0.5;
      lean.current.rotation.x += (ty - lean.current.rotation.x) * k * 0.5;
    }

    // lock: slides forward for a temporary lock, then rocks down for a full lock
    if (lock.current) {
      const fwd = smooth(0, 0.5, c.lock);
      const down = smooth(0.5, 1, c.lock);
      lock.current.position.set(P.lock.x + fwd * 0.14, P.lock.y - down * 0.05, 0);
      lock.current.rotation.z = down * 0.2;
    }

    // flashlight
    const L = c.light;
    mat.led.emissiveIntensity = L * 9;
    if (glowRef.current) {
      glowRef.current.visible = L > 0.01;
      glowRef.current.scale.setScalar(0.7 + L * 1.5);
      (glowRef.current.material as THREE.SpriteMaterial).opacity = L;
    }
    beamRef.current?.setIntensity(L);

    // cord + hook
    if (Math.abs(c.cord - lastCord.current) > 1e-4 && hook.current) {
      lastCord.current = c.cord;
      const e = c.cord;
      const swing = smooth(0, 0.35, e);
      const hx = P.hookTop.x + e * 8.6;
      const hy = P.hookTop.y + swing * 0.12 - e * 0.25;
      hook.current.position.set(hx, hy, 0);
      hook.current.rotation.z = (-Math.PI / 2) * swing;
      const start = new THREE.Vector3(P.exit.x, P.exit.y, 0);
      const end = new THREE.Vector3(hx, hy, 0);
      const mid = start.clone().lerp(end, 0.5);
      mid.x += 0.1 * (1 - e);
      mid.y -= 0.1 + e * 0.35;
      curve.points[0].copy(start);
      curve.points[1].copy(mid);
      curve.points[2].copy(end);
      curve.updateArcLengths();
      geo.ribbon.update(curve);
      mat.web.repeat.set(Math.max(1, curve.getLength() / 1.2), 1);
    }

    // bowl: twist off, travel, turn logo-down, unfold
    if (bowlTwist.current && bowlTravel.current) {
      bowlTwist.current.rotation.z = c.bowlTwist * 0.75;
      const out = c.bowlOut;
      const flip = c.bowlFlip;
      // lands in front of the drum, on the floor, so it stays in frame
      bowlTravel.current.position.set(
        out * 0.35 + flip * 0.15,
        -out * 0.1 - flip * 2.45,
        DIM.drumHalf + out * 1.9 + flip * 1.3,
      );
      bowlTravel.current.rotation.x = flip * (Math.PI / 2);
      const showInside = out > 0.001 || c.bowlUnfold > 0.001;
      if (floor.current) floor.current.visible = showInside;
      rings.current.forEach((r, i) => {
        if (!r) return;
        const u = c.bowlUnfold;
        r.position.z = FLOOR_Z - u * i * RING_H;
        r.scale.z = lerp(0.1, 1, u);
        r.visible = showInside;
      });
    }

    // kibble door + spill
    if (kLid.current) kLid.current.rotation.x = -c.kibbleLid * 1.85;
    spill.current.forEach((m, i) => {
      if (!m) return;
      const t = c.kibbleSpill * 0.62;
      m.visible = c.kibbleSpill > 0.001 && c.kibbleSpill < 0.999;
      const s = SPILL[i];
      m.position.set(s.p[0] + s.v[0] * t, s.p[1] + s.v[1] * t - 4.9 * t * t, s.p[2] + s.v[2] * t);
      m.rotation.set(t * 9 + i, t * 7, 0);
    });

    // waste bag
    if (cap.current) {
      cap.current.rotation.y = c.capTwist * 2.2;
      cap.current.position.y = P.cap.y - c.capTwist * 0.12;
    }
    if (bag.current) {
      const b = c.bag;
      bag.current.visible = b > 0.002;
      bag.current.scale.set(0.35 + 0.65 * smooth(0, 0.5, b), 0.001 + b * 1.45, 0.35 + 0.65 * smooth(0, 0.5, b));
      bag.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.3) * 0.05 * b;
    }
  });

  const strutMid = P.strutA.clone().add(P.strutB).multiplyScalar(0.5);
  const strutLen = P.strutA.distanceTo(P.strutB);
  const strutAngle = Math.atan2(P.strutB.y - P.strutA.y, P.strutB.x - P.strutA.x);

  return (
    <group ref={root}>
      <group ref={lean}>
        {/* moulded body: handle, drum and the strut under the drum */}
        <mesh geometry={geo.handle} material={[mat.body, mat.pad]} castShadow />
        <mesh geometry={geo.drum} material={mat.body} castShadow />
        <RoundedBox
          args={[strutLen + 0.2, STRUT.h, STRUT.w]}
          radius={0.11}
          smoothness={6}
          position={[strutMid.x, strutMid.y, 0]}
          rotation={[0, 0, strutAngle]}
          material={mat.body}
        />
        {/* mould seams where the two halves meet */}
        <mesh geometry={geo.seam} material={mat.seam} renderOrder={1} />
        <mesh geometry={geo.drumSeam} material={mat.seam} renderOrder={1} />

        {/* battery-door latch in front of the recessed pad */}
        <RoundedBox args={[0.14, 0.09, 0.3]} radius={0.03} smoothness={3} position={[P.latch, geo.latchY + 0.02, 0]} material={mat.pad} />

        {/* moulded screw holes */}
        {geo.holes.map((h, i) => (
          <mesh key={i} position={h.p} quaternion={h.q} material={mat.hole}>
            <cylinderGeometry args={[0.05, 0.05, 0.012, 20]} />
          </mesh>
        ))}
        {[1, -1].map((side) => (
          <mesh
            key={side}
            position={[STRUT_HOLE.x, STRUT_HOLE.y, side * (STRUT.w / 2 + 0.002)]}
            rotation={[Math.PI / 2, 0, 0]}
            material={mat.hole}
          >
            <cylinderGeometry args={[0.045, 0.045, 0.012, 20]} />
          </mesh>
        ))}

        {/* LED slide switch on the sloping back of the grip */}
        <group position={[P.switch.x + 0.01, P.switch.y, 0]} rotation={[0, 0, -0.34]}>
          <RoundedBox args={[0.1, 0.32, 0.17]} radius={0.03} smoothness={3} material={mat.trim} />
          {[-0.08, 0, 0.08].map((y) => (
            <mesh key={y} position={[-0.055, y, 0]} material={mat.trim}>
              <boxGeometry args={[0.03, 0.025, 0.14]} />
            </mesh>
          ))}
        </group>

        {/* thumb lock */}
        <group ref={lock} position={[P.lock.x, P.lock.y, 0]}>
          <mesh geometry={geo.lock} material={mat.lock} castShadow />
        </group>

        {/* flashlight: three LEDs in chrome reflectors on a black bezel, on the raked face of the nose */}
        <group position={[geo.lamp.at.x, geo.lamp.at.y, 0]} rotation={[0, 0, geo.lamp.angle]}>
          <mesh geometry={geo.bezel} material={mat.trim} />
          {LEDS.map(([z, y], i) => (
            <group key={i} position={[0, y, z]}>
              <mesh geometry={geo.reflector} material={mat.chrome} />
              <mesh geometry={geo.ledRim} material={mat.chrome} position={[0.04, 0, 0]} />
              <mesh material={mat.led} position={[0.012, 0, 0]} scale={[0.6, 1, 1]}>
                <sphereGeometry args={[0.05, 20, 14]} />
              </mesh>
            </group>
          ))}
          <sprite ref={glowRef} position={[0.22, 0, 0]} visible={false}>
            <spriteMaterial map={glow()} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
          {/* the beam leaves level, whatever the tilt of the face */}
          <group rotation={[0, 0, -geo.lamp.angle]}>{beam && <Beam ref={beamRef} />}</group>
        </group>
        {/* clear hood over the nose and the lens across the face */}
        <mesh geometry={geo.hood} material={mat.housing} />
        <mesh geometry={geo.lens} material={mat.housing} />

        {/* cord exit + webbing + snap hook */}
        <RoundedBox
          args={[0.18, 0.26, 0.66]}
          radius={0.07}
          smoothness={3}
          position={[P.exit.x - 0.03, P.exit.y + 0.02, 0]}
          rotation={[0, 0, -0.5]}
          material={mat.trim}
        />
        <mesh geometry={geo.ribbon.geometry} material={mat.cord} />
        <group ref={hook} position={[P.hookTop.x, P.hookTop.y, 0]}>
          {/* end stop on the webbing */}
          <RoundedBox args={[0.26, 0.5, 0.72]} radius={0.07} smoothness={4} position={[0, -0.2, 0]} material={mat.trim} />
          <mesh position={[0, -0.53, 0]} material={mat.cord}>
            <boxGeometry args={[0.035, 0.2, 0.4]} />
          </mesh>
          <mesh geometry={geo.hook.dRing} material={mat.hook} />
          <mesh geometry={geo.hook.eye} material={mat.hook} />
          <mesh geometry={geo.hook.barrel} material={mat.hook} />
          <mesh geometry={geo.hook.collar} material={mat.hook} />
          <mesh geometry={geo.hook.j} material={mat.hook} />
          <mesh geometry={geo.hook.gate} material={mat.hook} />
        </group>

        {/* bayonet seat on the drum face, seen when the bowl is off */}
        <mesh position={[0, 0, DIM.drumHalf + 0.004]} material={mat.trim}>
          <ringGeometry args={[1.18, 1.3, 96]} />
        </mesh>
        {[30, 150, 270].map((deg) => {
          const a = (deg * Math.PI) / 180;
          return (
            <RoundedBox
              key={deg}
              args={[0.34, 0.12, 0.06]}
              radius={0.03}
              smoothness={2}
              position={[Math.cos(a) * 1.42, Math.sin(a) * 1.42, DIM.drumHalf + 0.02]}
              rotation={[0, 0, a + Math.PI / 2]}
              material={mat.trim}
            />
          );
        })}

        {/* foldable bowl on the logo side: a deep lid with the silicone folded inside */}
        <group ref={bowlTravel} position={[0, 0, DIM.drumHalf]}>
          <group ref={bowlTwist}>
            <mesh geometry={geo.lid} material={mat.lid} castShadow />
            <mesh geometry={geo.lidFace} material={mat.lidFace} position={[0, 0, LID_T]} />
            <mesh position={[0, 0.02, LID_T + 0.002]} material={mat.logo}>
              <planeGeometry args={[0.66, 0.66]} />
            </mesh>
            {[94, -19, 224].map((deg) => {
              const a = (deg * Math.PI) / 180;
              return (
                <mesh key={deg} position={[Math.cos(a) * 1.12, Math.sin(a) * 1.12, LID_T]} scale={[1, 1, 0.5]} material={mat.lid}>
                  <sphereGeometry args={[0.08, 24, 16]} />
                </mesh>
              );
            })}
            <mesh ref={floor} geometry={geo.floor} material={mat.silicone} position={[0, 0, FLOOR_Z]} visible={false} />
            {geo.ring.map((g, i) => (
              <mesh
                key={i}
                ref={(m) => {
                  rings.current[i] = m;
                }}
                geometry={g}
                material={mat.silicone}
                visible={false}
              />
            ))}
          </group>
        </group>

        {/* frosted kibble cup on the other side, with its flip door */}
        <group position={[0, 0, -DIM.drumHalf]}>
          <mesh geometry={geo.cupWall} material={mat.cup} />
          <mesh geometry={geo.cupFace} material={mat.cup} position={[0, 0, -DIM.kibbleDepth]} />
          <RoundedBox
            args={[2.72, 0.085, 0.07]}
            radius={0.03}
            smoothness={3}
            position={[0, DOOR.hinge - 0.02, -DIM.kibbleDepth - 0.03]}
            material={mat.cup}
          />
          <instancedMesh ref={pile} args={[geo.kibble, mat.kib, KIBBLE_PILE.length]} />
          <group ref={kLid} position={[0, DOOR.hinge, -DIM.kibbleDepth]}>
            <mesh geometry={geo.door.panel} material={mat.door} position={[0, 0, -0.01]} />
            <mesh geometry={geo.door.border} material={mat.cup} position={[0, 0, -0.014]} />
            {/* finger tab on the top edge */}
            <RoundedBox args={[0.6, 0.05, 0.16]} radius={0.02} smoothness={2} position={[0, DOOR.h + 0.03, -0.09]} material={mat.cup} />
          </group>
          {SPILL.map((_, i) => (
            <mesh
              key={i}
              ref={(m) => {
                spill.current[i] = m;
              }}
              geometry={geo.kibble}
              material={mat.kib}
              visible={false}
            />
          ))}
        </group>

        {/* waste bag dispenser in the bottom of the grip */}
        <group position={[P.cap.x, 0, 0]} rotation={[0, 0, 0.03]}>
          <group ref={cap} position={[0, P.cap.y, 0]}>
            <mesh geometry={geo.cap} material={mat.cap} castShadow />
            <mesh
              geometry={geo.capFace}
              material={mat.capFace}
              position={[0, -DIM.capH / 2 - 0.0005, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            />
            <group ref={bag} position={[0, -DIM.capH / 2, 0]} visible={false}>
              <mesh geometry={geo.bag} material={mat.bag} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
