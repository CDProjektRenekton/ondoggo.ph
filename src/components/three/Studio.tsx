"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import type { World } from "./leash-state";

/**
 * Product-photography lighting baked into an environment map: a big soft key
 * from top-left, a thin rim strip from behind-right, a top light and a warm
 * bounce off the red seamless floor, matching the brand's studio shoot.
 * `world.night` dims everything so only the LED is left.
 */
export function Studio({ world, intensity = 1.35 }: { world?: World; intensity?: number }) {
  const scene = useThree((s) => s.scene);
  useFrame(() => {
    const night = world?.night ?? 0;
    scene.environmentIntensity = intensity * (1 - night * 0.86);
  });
  return (
    <>
      <Environment resolution={512} frames={1}>
        <color attach="background" args={["#1a0b0d"]} />
        <Lightformer form="rect" intensity={5} position={[-6, 7, 6]} scale={[9, 7, 1]} target={[0, 0, 0]} color="#fff6ec" />
        <Lightformer form="rect" intensity={9} position={[7, 2, -6]} scale={[1.2, 10, 1]} target={[0, 0, 0]} color="#ffe9e0" />
        <Lightformer form="rect" intensity={7} position={[-8, 1, -4]} scale={[1, 8, 1]} target={[0, 0, 0]} color="#fff0e6" />
        <Lightformer form="circle" intensity={2.5} position={[0, 9, 0]} scale={6} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.6} position={[2, -4, 7]} scale={[10, 2, 1]} target={[0, 0, 0]} color="#ff8a6a" />
        <Lightformer form="rect" intensity={2.2} position={[4, 3, 9]} scale={[6, 6, 1]} target={[0, 0, 0]} color="#ffffff" />
      </Environment>
    </>
  );
}
