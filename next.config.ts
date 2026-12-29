import type { NextConfig } from "next";

const HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)" },
];
/** The preview frame sends its own, much stricter policy. */
const PAGE_POLICY = "base-uri 'self'; form-action 'self'; frame-ancestors 'self'; object-src 'none'";

const config: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    { source: "/:path*", headers: HEADERS },
    { source: "/((?!api/preview).*)", headers: [{ key: "Content-Security-Policy", value: PAGE_POLICY }] },
  ],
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
