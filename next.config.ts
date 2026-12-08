import type { NextConfig } from "next";

// Cache Components is off on purpose: with it on, Next keeps visited routes
// mounted inside a hidden <Activity>, which would keep several WebGL contexts
// alive at once. This site is a small static storefront, so the classic
// rendering model is the better fit.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    optimizePackageImports: ["@react-three/drei"],
  },
};

export default nextConfig;
