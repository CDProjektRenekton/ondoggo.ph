"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { Suspense, useEffect } from "react";
import * as THREE from "three";
import { Leash } from "@/components/three/Leash";
import { Studio } from "@/components/three/Studio";
import { CameraRig } from "@/components/three/CameraRig";
import type { CameraPose, LeashChannels, Pose, World } from "@/components/three/leash-state";

export type StageRefs = {
  channels: LeashChannels;
  pose: Pose;
  offset: Pose;
  camera: CameraPose;
  world: World;
  tilt: { amount: number };
};

function Ready({ onReady }: { onReady?: () => void }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => onReady?.());
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

export default function StageScene({
  refs,
  active,
  onReady,
  eventSource,
}: {
  refs: StageRefs;
  active: boolean;
  onReady?: () => void;
  /** Element that feeds the pointer (the canvas itself ignores pointer events). */
  eventSource?: React.RefObject<HTMLElement | null>;
}) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0.4, 22], fov: 24 }}
      dpr={[1, 1.75]}
      gl={{ toneMapping: THREE.NeutralToneMapping, antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
      eventSource={eventSource as React.RefObject<HTMLElement> | undefined}
      eventPrefix="client"
    >
      <Studio world={refs.world} />
      <CameraRig pose={refs.camera} />
      <Suspense fallback={null}>
        <Leash channels={refs.channels} pose={refs.pose} offset={refs.offset} tilt={refs.tilt} />
        <Ready onReady={onReady} />
      </Suspense>
      <ContactShadows position={[0, -3.1, 0]} opacity={0.42} scale={34} blur={2.8} far={7} resolution={512} color="#3a0a10" />
    </Canvas>
  );
}
