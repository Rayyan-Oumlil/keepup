import type { NextConfig } from "next";

const config: NextConfig = {
  // The proxy cuts request bodies at 10 MB by default, which would silently break saving
  // a long history. The routes enforce their own, smaller limits.
  experimental: { proxyClientMaxBodySize: "45mb" },
};

export default config;
