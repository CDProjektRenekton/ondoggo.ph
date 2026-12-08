import * as THREE from "three";

// Surface texture for moulded plastic, rubber, paper and frosted parts.
// A small tileable noise map is projected from three sides in object space
// (triplanar), so a part needs no UVs and the grain sticks to it as it moves.
// The map stores the height and its slope, so the shader only reads it three
// times: cheap to run and, more importantly on Windows/Direct3D, cheap to
// compile. Mipmaps fade the grain out once it gets smaller than a pixel.

const SIZE = 256;
/** Noise cells across one tile; uv = position × freq / CELLS. */
const CELLS = 64;

let grainMap: THREE.DataTexture | null = null;

function makeGrainMap() {
  let seed = 20251208;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const lattice = (n: number) => Float32Array.from({ length: n * n }, rnd);
  const octave = (grid: Float32Array, n: number, out: Float32Array, weight: number) => {
    const step = SIZE / n;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const gx = x / step;
        const gy = y / step;
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        let fx = gx - x0;
        let fy = gy - y0;
        fx = fx * fx * (3 - 2 * fx);
        fy = fy * fy * (3 - 2 * fy);
        const at = (i: number, j: number) => grid[((j + n) % n) * n + ((i + n) % n)];
        const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
        const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
        out[y * SIZE + x] += (a + (b - a) * fy) * weight;
      }
    }
  };
  const h = new Float32Array(SIZE * SIZE);
  octave(lattice(CELLS), CELLS, h, 0.65);
  octave(lattice(CELLS * 2), CELLS * 2, h, 0.35);
  const gx = new Float32Array(SIZE * SIZE);
  const gy = new Float32Array(SIZE * SIZE);
  let max = 1e-6;
  const H = (x: number, y: number) => h[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      gx[i] = (H(x + 1, y) - H(x - 1, y)) / 2;
      gy[i] = (H(x, y + 1) - H(x, y - 1)) / 2;
      max = Math.max(max, Math.abs(gx[i]), Math.abs(gy[i]));
    }
  }
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    data[i * 4] = Math.round((gx[i] / max) * 127 + 128);
    data[i * 4 + 1] = Math.round((gy[i] / max) * 127 + 128);
    data[i * 4 + 2] = Math.round(h[i] * 255);
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export type Grain = {
  /** Noise cells per scene unit (1 u ≈ 3 cm). */
  freq: number;
  /** How far the grain tilts the surface normal; 0 keeps the part smooth. */
  amp: number;
  /** How much the grain varies roughness, 0–1. */
  rough?: number;
};

/**
 * Add the grain to a standard or physical material. Every material it is
 * applied to shares one shader per feature set, whatever its numbers.
 */
export function withGrain<M extends THREE.MeshStandardMaterial>(m: M, g: Grain): M {
  grainMap ??= makeGrainMap();
  const uniforms = {
    uGrainMap: { value: grainMap },
    uGrainScale: { value: g.freq / CELLS },
    uGrainAmp: { value: g.amp },
    uGrainRough: { value: g.rough ?? 0 },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGrainPos;\nvarying vec3 vGrainNormal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGrainPos = position;\nvGrainNormal = objectNormal;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vGrainPos;
varying vec3 vGrainNormal;
uniform mat3 normalMatrix;
uniform sampler2D uGrainMap;
uniform float uGrainScale;
uniform float uGrainAmp;
uniform float uGrainRough;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `vec3 grainW = pow(abs(normalize(vGrainNormal)), vec3(4.0));
grainW /= grainW.x + grainW.y + grainW.z;
vec3 grainP = vGrainPos * uGrainScale;
vec4 grainX = texture2D(uGrainMap, grainP.yz);
vec4 grainY = texture2D(uGrainMap, grainP.zx);
vec4 grainZ = texture2D(uGrainMap, grainP.xy);
vec3 grainG = 2.0 * (
  grainW.x * vec3(0.0, grainX.r - 0.5, grainX.g - 0.5) +
  grainW.y * vec3(grainY.g - 0.5, 0.0, grainY.r - 0.5) +
  grainW.z * vec3(grainZ.r - 0.5, grainZ.g - 0.5, 0.0));
float grainH = dot(grainW, vec3(grainX.b, grainY.b, grainZ.b));
#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor * (1.0 + uGrainRough * (grainH - 0.5) * 2.0), 0.03, 1.0);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{
  vec3 gv = normalMatrix * grainG;
  gv -= dot(gv, normal) * normal;
  normal = normalize(normal - uGrainAmp * gv);
}`,
      );
  };
  m.customProgramCacheKey = () => "grain";
  return m;
}
