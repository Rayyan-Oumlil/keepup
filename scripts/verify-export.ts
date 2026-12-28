// Proves an exported project installs, typechecks, builds and renders.
// Usage: npm run verify:export -- <emptyDir> [screenshot.png]
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { buildProjectFiles } from "../src/lib/export/project";
import { createDocumentStream } from "../src/lib/html/stream";
import { SCREENS } from "../src/lib/model/demoScreens";
import { finalizeSpec } from "../src/lib/spec/graph";
import { EMPTY_SPEC } from "../src/lib/spec/types";

const [dir, shot] = process.argv.slice(2);
if (!dir) throw new Error("Pass an empty output directory.");

for (const [index, screen] of SCREENS.entries()) {
  const stream = createDocumentStream(EMPTY_SPEC, null);
  stream.push(`${screen.html}<i data-icon="arrow-right"></i>`);
  stream.end();
  const out = path.resolve(dir, `screen-${index}`);
  for (const [name, text] of Object.entries(buildProjectFiles(finalizeSpec(stream.spec())))) {
    const file = path.join(out, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}

const first = path.resolve(dir, "screen-0");
const run = (command: string, cwd: string) => execSync(command, { cwd, stdio: "inherit" });
run("npm install --no-fund --no-audit", first);
// The other screens share one install: only their sources differ.
for (let i = 0; i < SCREENS.length; i += 1) {
  const folder = path.resolve(dir, `screen-${i}`);
  if (i) {
    const { symlinkSync } = await import("node:fs");
    symlinkSync(path.join(first, "node_modules"), path.join(folder, "node_modules"), "junction");
  }
  run("npm run build", folder);
}

const { preview } = await import(pathToFileURL(path.join(first, "node_modules/vite/dist/node/index.js")).href);
const server = await preview({ root: first, configFile: path.join(first, "vite.config.ts"), preview: { port: 3219 } });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto("http://localhost:3219");
await page.getByRole("heading", { name: "Simple pricing" }).waitFor();
if (shot) await page.screenshot({ path: shot });
await browser.close();
await server.close();
if (errors.length) throw new Error(errors.join("; "));
console.log("EXPORT OK");
