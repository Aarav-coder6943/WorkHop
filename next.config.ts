import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // MapLibre GL ships WebGL code that must not be transpiled/bundled away.
  transpilePackages: ["maplibre-gl"],
};

export default nextConfig;
