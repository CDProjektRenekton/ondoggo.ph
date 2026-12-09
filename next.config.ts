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
  // The local-only database is never bundled; see src/lib/server/db.ts.
  serverExternalPackages: ["@electric-sql/pglite"],
  async headers() {
    return [
      {
        // admin pages: never framed, indexed or leaked through the Referer header
        source: "/admin/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
