"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { Suspense, useEffect } from "react";
import * as THREE from "three";
import { Leash } from "@/components/three/Leash";
import { Studio } from "@/components/three/Studio";
import { CameraRig } from "@/components/three/CameraRig";
import type { CameraPose, LeashChannels, Pose, World } from "@/components/three/leash-state";

export type ProductRefs = {
  channels: LeashChannels;
  pose: Pose;
  /** What the drag gesture writes; eased into `offset` every frame. */
  spin: { ry: number; rx: number };
  offset: Pose;
  camera: CameraPose;
  world: World;
};

function Spin({ refs }: { refs: ProductRefs }) {
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 7);
    refs.offset.ry += (refs.spin.ry - refs.offset.ry) * k;
    refs.offset.rx += (refs.spin.rx - refs.offset.rx) * k;
  });
  return null;
}

function Ready({ onReady }: { onReady?: () => void }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => onReady?.());
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

export default function ProductScene({ refs, active, onReady }: { refs: ProductRefs; active: boolean; onReady?: () => void }) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0.4, 22], fov: 24 }}
      dpr={[1, 1.75]}
      gl={{ toneMapping: THREE.NeutralToneMapping, antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
    >
      <Studio world={refs.world} />
      <CameraRig pose={refs.camera} portraitPush={1.6} />
      <Spin refs={refs} />
      <Suspense fallback={null}>
        <Leash channels={refs.channels} pose={refs.pose} offset={refs.offset} />
        <Ready onReady={onReady} />
      </Suspense>
      <ContactShadows position={[0, -3.4, 0]} opacity={0.4} scale={30} blur={2.8} far={7} resolution={512} color="#3a0a10" />
    </Canvas>
  );
}
