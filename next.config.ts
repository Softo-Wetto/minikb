import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    // Cloudflare Workers Builds restores .next/cache between deploys, and the
    // restored Turbopack cache served a stale globals.css (old design tokens,
    // no component styles) while the pages themselves rebuilt. Build cold.
    turbopackFileSystemCacheForBuild: false,
  },
};

export default nextConfig;
