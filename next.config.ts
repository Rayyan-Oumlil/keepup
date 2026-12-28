import type { NextConfig } from "next";

const config: NextConfig = {
  // The proxy cuts request bodies at 10 MB by default, which would silently break saving
  // a long history. The routes enforce their own, smaller limits.
  // The vendor route reads these from node_modules at run time, which a hosted build would leave out.
  outputFileTracingIncludes: {
    "/api/vendor/*": [
      "./node_modules/@tailwindcss/browser/dist/index.global.js",
      "./node_modules/lucide/dist/umd/lucide.min.js",
      "./node_modules/axe-core/axe.min.js",
      "./node_modules/@fontsource-variable/*/files/*-latin-wght-normal.woff2",
    ],
  },
  experimental: { proxyClientMaxBodySize: "45mb" },
};

export default config;
