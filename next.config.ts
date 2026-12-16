import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    // Cloudflare Workers Builds restores .next/cache between deploys, and the
    // restored Turbopack cache served a stale globals.css (old design tokens,
    // no component styles) while the pages themselves rebuilt. Build cold.
    turbopackFileSystemCacheForBuild: false,
    // How long a page loaded on hover (see AppLink) can be reused. Short, so
    // someone else's edit shows up quickly; our own saves clear it at once.
    staleTimes: { static: 30 },
  },
};

export default nextConfig;
