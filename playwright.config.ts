import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

const PORT = 3217;
/** A throwaway data folder, so tests never touch your projects or key. */
export const DATA = resolve(".e2e-data");

// The config is loaded again in each worker; only the first load may wipe.
if (!process.env.KEEPUP_E2E) {
  rmSync(DATA, { recursive: true, force: true });
  process.env.KEEPUP_E2E = "1";
}

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  // One server and one data folder, so one test at a time.
  workers: 1,
  // Uses the installed Chrome, so no browser download is needed.
  // Wide enough for the desktop preview at full size: Playwright cannot aim inside a scaled frame.
  use: { baseURL: `http://127.0.0.1:${PORT}`, channel: "chrome", screenshot: "only-on-failure", viewport: { width: 1600, height: 900 } },
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    env: { KEEPUP_DATA_DIR: DATA },
    reuseExistingServer: false,
  },
});
