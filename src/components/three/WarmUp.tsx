"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";

/**
 * Keeps its children hidden until the GPU has compiled their shaders, then
 * shows them and calls onReady on the next frame.
 *
 * The models use a dozen physical-material variants. Compiled on first draw,
 * they freeze the page for seconds on Windows (Direct3D compiles slowly).
 * compileAsync starts every program without waiting on it (three's compile
 * walks hidden objects too), and the page keeps running meanwhile.
 *
 * Frosted and clear parts make three draw the opaque ones a second time into
 * an offscreen target, without tone mapping: another program each. Compiling
 * once more with a target bound prepares those as well.
 */
export function WarmUp({ children, onReady }: { children: React.ReactNode; onReady?: () => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const [shown, setShown] = useState(false);
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  });

  useLayoutEffect(() => {
    let alive = true;
    let raf = 0;
    const offscreen = new THREE.WebGLRenderTarget(1, 1);
    const bound = gl.getRenderTarget();
    // offscreen first: a material reports on the program it was given last
    gl.setRenderTarget(offscreen);
    const offScreen = gl.compileAsync(scene, camera);
    gl.setRenderTarget(bound);
    const onScreen = gl.compileAsync(scene, camera);
    Promise.all([offScreen, onScreen])
      .catch(() => undefined)
      .then(() => {
        if (!alive) return;
        setShown(true);
        raf = requestAnimationFrame(() => alive && ready.current?.());
      });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      offscreen.dispose();
    };
    // compile once, when the suspended models have mounted
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <group visible={shown}>{children}</group>;
}
