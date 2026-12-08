"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { CameraPose } from "./leash-state";

/**
 * Moves the camera to a pose object every frame. The pose is written by GSAP
 * timelines; light damping here removes any stepping from scroll input.
 * On portrait screens the camera backs off so the framing still holds.
 */
export function CameraRig({ pose, damping = 6, portraitPush = 1.45 }: { pose: CameraPose; damping?: number; portraitPush?: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const look = useRef(new THREE.Vector3(pose.tx, pose.ty, pose.tz));
  const tmp = useRef(new THREE.Vector3());
  const first = useRef(true);

  useFrame((_, dt) => {
    const aspect = size.width / Math.max(1, size.height);
    const push = aspect < 1 ? THREE.MathUtils.lerp(portraitPush, 1, Math.max(0, aspect - 0.45) / 0.55) : 1;
    tmp.current.set(pose.x * push, pose.y * push, pose.z * push);
    const k = first.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * damping);
    camera.position.lerp(tmp.current, k);
    look.current.lerp(tmp.current.set(pose.tx, pose.ty, pose.tz), k);
    camera.lookAt(look.current);
    if (Math.abs(camera.fov - pose.fov) > 0.01) {
      camera.fov += (pose.fov - camera.fov) * k;
      camera.updateProjectionMatrix();
    }
    first.current = false;
  });
  return null;
}
