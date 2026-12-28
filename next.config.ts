import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only the Docker image needs this, and "next start" does not work with it.
  output: process.env.STANDALONE ? "standalone" : undefined,
  // Cache Components streams every page with a 200, so missing titles could not return a real 404.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
