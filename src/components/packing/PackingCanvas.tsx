"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { Leash } from "@/components/three/Leash";
import { MailerBox, openBox, BOX } from "@/components/three/MailerBox";
import { Studio } from "@/components/three/Studio";
import { CameraRig } from "@/components/three/CameraRig";
import { cam, pose, restChannels } from "@/components/three/leash-state";
import type { PackingRequest } from "@/lib/store";

type Props = {
  request: PackingRequest;
  /** Called with the finished timeline so the overlay can add its own exit. */
  onTimeline: (tl: gsap.core.Timeline) => void;
};

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    // one frame after the suspended textures resolve
    const id = requestAnimationFrame(onReady);
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

export default function PackingCanvas({ request, onTimeline }: Props) {
  const channels = useMemo(() => restChannels(), []);
  const box = useMemo(() => openBox(), []);
  // centre of the leash footprint once it lies flat in the tray
  const rest = { x: 1.05, y: BOX.t + 1.27, z: 0.55 };
  const p = useMemo(() => pose({ x: rest.x - 0.6, y: 9.5, z: rest.z + 0.4, rx: -0.5, ry: 0.7, rz: 0.35 }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const camera = useMemo(() => cam({ x: 0.8, y: 18.5, z: 34, tx: 0, ty: 6, tz: 0, fov: 30 }), []);
  const squash = useRef<THREE.Group>(null);
  const started = useRef(false);

  const start = () => {
    if (started.current) return;
    started.current = true;
    const tl = gsap.timeline();
    tl.to(p, { y: rest.y - 0.06, duration: 0.8, ease: "power2.in" }, 0.1)
      .to(p, { y: rest.y, duration: 0.18, ease: "power1.out" }, 0.9)
      .to(p, { rx: -Math.PI / 2, ry: 0, rz: 0, x: rest.x, z: rest.z, duration: 0.85, ease: "power2.inOut" }, 0.1)
      .to(box, { tissue: 1, duration: 0.6, ease: "power2.inOut" }, 1.0)
      .to(box, { close: 1, duration: 0.7, ease: "power3.inOut" }, 1.45)
      .add(() => {
        if (squash.current) {
          gsap.fromTo(squash.current.scale, { y: 0.96, x: 1.015, z: 1.015 }, { y: 1, x: 1, z: 1, duration: 0.28, ease: "power2.out" });
        }
      }, 2.12)
      .to(camera, { x: 0.5, y: 12.5, z: 19.5, ty: 1.8, duration: 1.4, ease: "power2.inOut" }, 1.3);
    if (request.kind === "order") {
      tl.to(box, { label: 1, duration: 0.4, ease: "back.out(1.6)" }, 2.25);
    }
    onTimeline(tl);
  };

  return (
    <Canvas
      camera={{ position: [0.8, 18.5, 34], fov: 30 }}
      dpr={[1, 1.75]}
      gl={{ toneMapping: THREE.NeutralToneMapping, antialias: true, alpha: true }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Studio intensity={1.25} />
      <CameraRig pose={camera} damping={8} portraitPush={1.7} />
      <Suspense fallback={null}>
        <group ref={squash}>
          <MailerBox channels={box} orderId={request.kind === "order" ? request.orderId : undefined} />
        </group>
        <Leash channels={channels} pose={p} flavor={request.flavor} beam={false} />
        <Ready onReady={start} />
      </Suspense>
      <ContactShadows position={[0, -0.01, 0]} opacity={0.55} scale={22} blur={2.2} far={6} color="#2a080e" />
    </Canvas>
  );
}
