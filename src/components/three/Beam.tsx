"use client";

import { useImperativeHandle, useMemo, type Ref } from "react";
import * as THREE from "three";

// A soft volumetric cone thrown forward from the LED lens.
// Additive, depth-tested, and fades along its length and towards its edges.

const vert = /* glsl */ `
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    // cone is built along +y with the apex at the top; after rotation it
    // points along +x. uv.y = 1 at the apex.
    vAlong = 1.0 - uv.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const frag = /* glsl */ `
  uniform float uIntensity;
  uniform vec3 uColor;
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    float facing = abs(dot(normalize(vN), normalize(vView)));
    float edge = pow(max(facing, 0.0), 1.6);
    float fall = pow(max(1.0 - vAlong, 0.0), 1.8) * smoothstep(0.0, 0.06, vAlong);
    float a = uIntensity * edge * fall * 0.55;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

export function Beam({ ref, length = 8, radius = 2.4 }: { ref?: Ref<{ setIntensity: (n: number) => void }>; length?: number; radius?: number }) {
  const { geometry, material } = useMemo(() => {
    const g = new THREE.ConeGeometry(radius, length, 64, 1, true);
    // apex at origin, opening along +x, tipped slightly down like a hand-held light
    g.translate(0, -length / 2, 0);
    g.rotateZ(Math.PI / 2);
    g.rotateZ(-0.12);
    const m = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: {
        uIntensity: { value: 0 },
        uColor: { value: new THREE.Color("#fff1d8") },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    return { geometry: g, material: m };
  }, [length, radius]);

  const mesh = useMemo(() => new THREE.Mesh(geometry, material), [geometry, material]);

  useImperativeHandle(
    ref,
    () => ({
      setIntensity: (n: number) => {
        material.uniforms.uIntensity.value = n;
        mesh.visible = n > 0.01;
      },
    }),
    [material, mesh],
  );

  return <primitive object={mesh} position={[0.1, 0, 0]} visible={false} />;
}
