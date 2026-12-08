import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The 3D scenes keep their animation state in plain mutable objects that
    // GSAP writes and useFrame reads every frame (the React Three Fiber way),
    // and they mutate three.js objects in place. That is deliberate here.
    files: ["src/components/three/**", "src/components/home/**", "src/components/product/**", "src/components/packing/**"],
    rules: { "react-hooks/immutability": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
