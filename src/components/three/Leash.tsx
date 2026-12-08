"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import {
  DIM,
  Ribbon,
  bagGeometry,
  bowlRing,
  flipLidGeometry,
  handleGeometry,
  kibbleCup,
  kibbleGeometry,
  roundedDisc,
  toU,
} from "./geometry";
import { glow, knurl, lidBump, logoDecal, webbing } from "./textures";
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
  lens: toU(808, 407),
  lock: toU(300, 372),
  strip: toU(595, 330),
  switch: toU(262, 466),
  cap: toU(281, 779),
  strutA: toU(350, 746),
  strutB: toU(585, 744),
};

const SCREWS = [toU(342, 468), toU(686, 392), toU(300, 690)];

const KIBBLE_PILE = (() => {
  // deterministic pile in the lower half of the cup
  const out: [number, number, number, number][] = [];
  let s = 11;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 46; i++) {
    const a = Math.PI * (1.05 + r() * 0.9);
    const d = 0.25 + Math.sqrt(r()) * 1.15;
    const y = Math.sin(a) * d * 0.9 - 0.1;
    if (y > -0.05) continue;
    out.push([Math.cos(a) * d, y, -0.08 - r() * 0.28, r() * Math.PI]);
  }
  return out;
})();

const SPILL = [
  { p: [0.2, 0.35, -0.45], v: [0.6, 2.6, -1.8] },
  { p: [-0.3, 0.4, -0.45], v: [-0.7, 2.9, -1.5] },
  { p: [0.0, 0.5, -0.45], v: [0.1, 3.2, -2.2] },
  { p: [0.5, 0.3, -0.45], v: [1.1, 2.2, -1.2] },
  { p: [-0.6, 0.3, -0.45], v: [-1.2, 2.4, -1.9] },
  { p: [0.25, 0.45, -0.45], v: [0.4, 3.6, -1.0] },
] as const;

export function Leash({ channels, pose, offset, flavor, tilt, beam = true }: Props) {
  const storeFlavor = useFlavor((s) => s.flavor);
  const target = (flavor ?? storeFlavor) === "strawberry-milk" ? 1 : 0;
  const mix = useRef(target);

  const geo = useMemo(() => {
    return {
      handle: handleGeometry(),
      drum: roundedDisc(DIM.drumR, DIM.drumHalf, 0.16),
      lid: roundedDisc(DIM.lidR, DIM.lidHalf, 0.07, { front: false }),
      lidFace: new THREE.CircleGeometry(DIM.lidR - 0.07, 128),
      ring: [0, 1, 2].map((i) => bowlRing(1.42 - i * 0.07, 1.39 - i * 0.07, 0.3)),
      cup: kibbleCup(1.58, DIM.kibbleDepth),
      flip: flipLidGeometry(1.5, 0.12),
      kibble: kibbleGeometry(),
      bag: bagGeometry(),
      cap: (() => {
        const R = DIM.capR;
        const h = DIM.capH;
        const f = 0.06;
        const prof: THREE.Vector2[] = [new THREE.Vector2(0.0001, -h / 2)];
        for (let i = 0; i <= 6; i++) {
          const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
          prof.push(new THREE.Vector2(R - f + Math.cos(a) * f, -h / 2 + f + Math.sin(a) * f));
        }
        prof.push(new THREE.Vector2(R, h / 2));
        prof.push(new THREE.Vector2(R - 0.08, h / 2));
        const g = new THREE.LatheGeometry(prof, 96);
        g.computeVertexNormals();
        return g;
      })(),
      ribbon: new Ribbon(64, 0.2, 0.03),
    };
  }, []);

  const mat = useMemo(() => {
    const p = PALETTES["blueberry-cream"];
    const body = new THREE.MeshPhysicalMaterial({
      color: p.body,
      roughness: p.bodyRough,
      clearcoat: p.bodyCoat,
      clearcoatRoughness: 0.35,
    });
    const trim = new THREE.MeshPhysicalMaterial({ color: p.trim, roughness: 0.55, clearcoat: 0.2 });
    const lid = new THREE.MeshPhysicalMaterial({ color: p.lid, roughness: 0.62, clearcoat: 0.1 });
    const lidFace = new THREE.MeshPhysicalMaterial({
      color: p.lid,
      roughness: 0.62,
      clearcoat: 0.1,
      bumpMap: lidBump(),
      bumpScale: 2.2,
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
    const knurlMap = knurl();
    const cap = new THREE.MeshPhysicalMaterial({
      color: p.cap,
      roughness: 0.5,
      bumpMap: knurlMap,
      bumpScale: 1.5,
    });
    const lens = new THREE.MeshPhysicalMaterial({
      color: p.lens,
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: 0.28,
      clearcoat: 1,
      ior: 1.5,
      specularIntensity: 1,
      depthWrite: false,
    });
    const led = new THREE.MeshStandardMaterial({
      color: "#fbfaf5",
      emissive: new THREE.Color("#fff1d6"),
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const chrome = new THREE.MeshStandardMaterial({ color: "#e8e8ea", metalness: 1, roughness: 0.18 });
    const hook = new THREE.MeshStandardMaterial({ color: p.hook, metalness: 1, roughness: p.hookRough });
    const cup = new THREE.MeshPhysicalMaterial({
      color: p.cup,
      roughness: 0.28,
      transparent: true,
      opacity: 0.4,
      clearcoat: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const flip = cup.clone();
    flip.opacity = 0.55;
    const kib = new THREE.MeshStandardMaterial({ color: "#7c4a22", roughness: 0.85 });
    const web = webbing();
    const cord = new THREE.MeshStandardMaterial({ map: web, roughness: 0.75 });
    const bag = new THREE.MeshPhysicalMaterial({
      color: "#0e0e10",
      roughness: 0.35,
      clearcoat: 0.6,
      side: THREE.DoubleSide,
    });
    const screw = new THREE.MeshStandardMaterial({ color: "#0b0b0e", roughness: 0.4 });
    return { body, trim, lid, lidFace, logo, cap, lens, led, chrome, hook, cup, flip, kib, cord, web, bag, screw };
  }, []);

  // apply the palette for the current mix
  const applyPalette = (t: number) => {
    const a = PALETTES["blueberry-cream"];
    const b = PALETTES["strawberry-milk"];
    mixColor(mat.body.color, a.body, b.body, t);
    mat.body.roughness = lerp(a.bodyRough, b.bodyRough, t);
    mat.body.clearcoat = lerp(a.bodyCoat, b.bodyCoat, t);
    mixColor(mat.trim.color, a.trim, b.trim, t);
    mixColor(mat.lid.color, a.lid, b.lid, t);
    mixColor(mat.lidFace.color, a.lid, b.lid, t);
    mixColor(mat.logo.color, a.logo, b.logo, t);
    mixColor(mat.cap.color, a.cap, b.cap, t);
    mixColor(mat.lens.color, a.lens, b.lens, t);
    mixColor(mat.cup.color, a.cup, b.cup, t);
    mixColor(mat.flip.color, a.cup, b.cup, t);
    mixColor(mat.hook.color, a.hook, b.hook, t);
    mat.hook.roughness = lerp(a.hookRough, b.hookRough, t);
  };

  useEffect(() => {
    applyPalette(mix.current);
    return () => {
      Object.values(geo).forEach((g) => {
        if (Array.isArray(g)) g.forEach((x) => x.dispose());
        else if (g instanceof THREE.BufferGeometry) g.dispose();
        else if (g instanceof Ribbon) g.geometry.dispose();
      });
      Object.values(mat).forEach((m) => {
        if (m instanceof THREE.Material) m.dispose();
      });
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

    // lock button: forward for temporary lock, then down for full lock
    if (lock.current) {
      const fwd = smooth(0, 0.5, c.lock);
      const down = smooth(0.5, 1, c.lock);
      lock.current.position.set(P.lock.x + fwd * 0.16, P.lock.y - down * 0.1, 0);
      lock.current.rotation.z = 0.28 - down * 0.32;
    }

    // flashlight
    const L = c.light;
    mat.led.emissiveIntensity = L * 9;
    if (glowRef.current) {
      glowRef.current.visible = L > 0.01;
      glowRef.current.scale.setScalar(0.6 + L * 1.4);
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
      const end = new THREE.Vector3(hx + Math.sin(-hook.current.rotation.z) * 0.02, hy, 0);
      const mid = start.clone().lerp(end, 0.5);
      mid.x += 0.1 * (1 - e);
      mid.y -= 0.12 + e * 0.35;
      curve.points[0].copy(start);
      curve.points[1].copy(mid);
      curve.points[2].copy(end);
      curve.updateArcLengths();
      geo.ribbon.update(curve);
      mat.web.repeat.set(Math.max(1, curve.getLength() / 0.8), 1);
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
      rings.current.forEach((r, i) => {
        if (!r) return;
        const u = c.bowlUnfold;
        r.position.z = -0.005 - u * i * 0.27;
        r.scale.z = lerp(0.06, 1, u);
        r.visible = out > 0.001 || u > 0.001;
      });
    }

    // kibble lid + spill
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

  const zFace = DIM.handleDepth / 2 + DIM.handleBevel;

  return (
    <group ref={root}>
      <group ref={lean}>
        {/* body */}
        <mesh geometry={geo.handle} material={mat.body} castShadow />
        <mesh geometry={geo.drum} material={mat.body} castShadow />
        <RoundedBox
          args={[P.strutB.x - P.strutA.x, 0.2, 0.62]}
          radius={0.08}
          smoothness={4}
          position={[(P.strutA.x + P.strutB.x) / 2, P.strutA.y, 0]}
          material={mat.body}
        />
        {/* battery cover strip on top */}
        <RoundedBox args={[1.9, 0.1, 0.6]} radius={0.045} smoothness={4} position={[P.strip.x, P.strip.y + 0.01, 0]} material={mat.trim} />
        {/* LED slide switch on the back of the handle */}
        <RoundedBox args={[0.12, 0.3, 0.22]} radius={0.04} smoothness={3} position={[P.switch.x + 0.02, P.switch.y, 0]} rotation={[0, 0, 0.3]} material={mat.trim} />
        {/* screws */}
        {SCREWS.map((s, i) => (
          <group key={i}>
            <mesh position={[s.x, s.y, zFace + 0.002]} rotation={[Math.PI / 2, 0, 0]} material={mat.screw}>
              <cylinderGeometry args={[0.045, 0.045, 0.02, 16]} />
            </mesh>
            <mesh position={[s.x, s.y, -zFace - 0.002]} rotation={[Math.PI / 2, 0, 0]} material={mat.screw}>
              <cylinderGeometry args={[0.045, 0.045, 0.02, 16]} />
            </mesh>
          </group>
        ))}

        {/* leash lock button */}
        <group ref={lock} position={[P.lock.x, P.lock.y, 0]} rotation={[0, 0, 0.28]}>
          <RoundedBox args={[0.78, 0.24, 0.5]} radius={0.09} smoothness={4} position={[-0.12, 0.02, 0]} material={mat.trim} />
        </group>

        {/* flashlight */}
        <group position={[P.lens.x - 0.02, P.lens.y, 0]}>
          <RoundedBox args={[0.2, 1.0, 0.92]} radius={0.09} smoothness={4} material={mat.lens} />
          {[
            [0.14, 0],
            [-0.1, -0.17],
            [-0.1, 0.17],
          ].map(([y, z], i) => (
            <group key={i} position={[-0.02, y, z]}>
              <mesh material={mat.led}>
                <sphereGeometry args={[0.07, 20, 14]} />
              </mesh>
              <mesh rotation={[0, Math.PI / 2, 0]} material={mat.chrome}>
                <torusGeometry args={[0.1, 0.022, 10, 28]} />
              </mesh>
            </group>
          ))}
          <sprite ref={glowRef} position={[0.18, 0, 0]} visible={false}>
            <spriteMaterial map={glow()} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
          {beam && <Beam ref={beamRef} />}
        </group>

        {/* cord exit + webbing + snap hook */}
        <RoundedBox args={[0.22, 0.2, 0.42]} radius={0.06} smoothness={3} position={[P.exit.x - 0.02, P.exit.y, 0]} rotation={[0, 0, -0.5]} material={mat.trim} />
        <mesh geometry={geo.ribbon.geometry} material={mat.cord} />
        <group ref={hook} position={[P.hookTop.x, P.hookTop.y, 0]}>
          <mesh material={mat.hook}>
            <torusGeometry args={[0.09, 0.028, 12, 28]} />
          </mesh>
          <mesh position={[0, -0.2, 0]} material={mat.hook}>
            <cylinderGeometry args={[0.055, 0.05, 0.22, 20]} />
          </mesh>
          <mesh position={[0, -0.36, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat.hook}>
            <cylinderGeometry args={[0.08, 0.08, 0.1, 20]} />
          </mesh>
          <mesh position={[0, -0.86, 0]} scale={[1, 3.1, 1]} material={mat.hook}>
            <torusGeometry args={[0.15, 0.04, 14, 48]} />
          </mesh>
          <mesh position={[0.085, -0.8, 0]} rotation={[0, 0, 0.08]} material={mat.hook}>
            <cylinderGeometry args={[0.025, 0.025, 0.62, 10]} />
          </mesh>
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

        {/* foldable bowl on the logo side */}
        <group ref={bowlTravel} position={[0, 0, DIM.drumHalf]}>
          <group ref={bowlTwist}>
            <mesh geometry={geo.lid} material={mat.lid} position={[0, 0, DIM.lidHalf]} />
            <mesh geometry={geo.lidFace} material={mat.lidFace} position={[0, 0, DIM.lidHalf * 2 + 0.0005]} />
            <mesh position={[0, 0.02, DIM.lidHalf * 2 + 0.003]} material={mat.logo}>
              <planeGeometry args={[0.66, 0.66]} />
            </mesh>
            {[97, -21, 222].map((deg) => {
              const a = (deg * Math.PI) / 180;
              return (
                <mesh key={deg} position={[Math.cos(a) * 1.13, Math.sin(a) * 1.13, DIM.lidHalf * 2]} scale={[1, 1, 0.45]} material={mat.lid}>
                  <sphereGeometry args={[0.075, 18, 12]} />
                </mesh>
              );
            })}
            {geo.ring.map((g, i) => (
              <mesh
                key={i}
                ref={(m) => {
                  rings.current[i] = m;
                }}
                geometry={g}
                material={mat.body}
                visible={false}
              />
            ))}
          </group>
        </group>

        {/* kibble storage on the other side */}
        <group position={[0, 0, -DIM.drumHalf]}>
          <mesh geometry={geo.cup} material={mat.cup} renderOrder={2} />
          <instancedMesh ref={pile} args={[geo.kibble, mat.kib, KIBBLE_PILE.length]} />
          <group ref={kLid} position={[0, 0.12, -DIM.kibbleDepth - 0.012]}>
            <mesh geometry={geo.flip} material={mat.flip} position={[0, 0, -0.035]} renderOrder={3} />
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
        <group position={[P.cap.x, 0, 0]} rotation={[0, 0, -0.1]}>
          <group ref={cap} position={[0, P.cap.y, 0]}>
            <mesh geometry={geo.cap} material={mat.cap} />
            <mesh position={[0, -DIM.capH / 2 - 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat.trim}>
              <circleGeometry args={[0.12, 24]} />
            </mesh>
            <group ref={bag} position={[0, -DIM.capH / 2, 0]} visible={false}>
              <mesh geometry={geo.bag} material={mat.bag} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
