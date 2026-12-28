import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const runtime = "nodejs";

const script = "text/javascript; charset=utf-8";
const font = (name: string) => ({
  path: `@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`,
  type: "font/woff2",
});

/** A fixed list: nothing outside it can be read. */
const FILES: Record<string, { path: string; type: string }> = {
  "tailwind.js": { path: "@tailwindcss/browser/dist/index.global.js", type: script },
  "lucide.js": { path: "lucide/dist/umd/lucide.min.js", type: script },
  "axe.js": { path: "axe-core/axe.min.js", type: script },
  "geist.woff2": font("geist"),
  "inter.woff2": font("inter"),
  "fraunces.woff2": font("fraunces"),
  "space-grotesk.woff2": font("space-grotesk"),
};

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!Object.hasOwn(FILES, file)) return new Response("Not found", { status: 404 });
  const { path, type } = FILES[file];
  const body = await readFile(join(process.cwd(), "node_modules", ...path.split("/")));
  return new Response(body, {
    headers: {
      "content-type": type,
      // The preview frame has an opaque origin, so fonts are a cross-origin load to it.
      "access-control-allow-origin": "*",
      "cache-control": "public, max-age=3600",
    },
  });
}
