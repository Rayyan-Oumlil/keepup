import { randomBytes } from "node:crypto";
import { rootCss, TAILWIND_THEME } from "@/lib/theme/css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FONT_FACES = [
  ["Geist Variable", "geist"],
  ["Inter Variable", "inter"],
  ["Fraunces Variable", "fraunces"],
  ["Space Grotesk Variable", "space-grotesk"],
];

function document(nonce: string): string {
  const faces = FONT_FACES.map(
    ([family, file]) =>
      `@font-face{font-family:'${family}';font-weight:100 900;font-display:swap;src:url(/api/vendor/${file}.woff2) format('woff2')}`,
  ).join("");
  const script = (src: string) => `<script nonce="${nonce}" src="${src}"></script>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Preview</title>
<style>${faces}${rootCss()}</style>
<style type="text/tailwindcss">${TAILWIND_THEME}
#app > * { animation: kp-in 180ms ease-out; }
@keyframes kp-in { from { opacity: 0; transform: translateY(4px); } }
@media (prefers-reduced-motion: reduce) { #app > * { animation: none; } }</style>
</head>
<body>
<div id="app"></div>
<div id="overlay" aria-hidden="true"></div>
${script("/api/vendor/tailwind.js")}
${script("/api/vendor/lucide.js")}
${script("/preview-runtime.js")}
</body>
</html>`;
}

export function GET(request: Request) {
  const nonce = randomBytes(16).toString("base64");
  const origin = `http://${request.headers.get("host")}`;
  // Model-written markup is rendered here, so nothing in it may run or reach out.
  const policy = [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    "style-src 'unsafe-inline'",
    "img-src data:",
    `font-src ${origin} data:`,
    "connect-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'self'",
  ].join("; ");
  return new Response(document(nonce), {
    headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": policy, "cache-control": "no-store" },
  });
}
