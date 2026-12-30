// Records the README demo on the hosted site, which has sharing: npm run demo:video -- https://keepup.rayyanoumlil.com
// It spends three of the day's drawings. The link it makes is removed again. A copy you run yourself has no Share.
// Needs ffmpeg on PATH, or its path in FFMPEG. Waiting for the model is played faster.
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Locator } from "@playwright/test";

const [base = "http://127.0.0.1:3218", out = "docs/demo"] = process.argv.slice(2);
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const SIZE = { width: 1440, height: 810 };
const DRAWING = 240_000;
const FASTER = 4;

const ffmpeg = (...args: string[]) => execFileSync(FFMPEG, ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
execFileSync(FFMPEG, ["-version"], { stdio: "ignore" }); // Fail before spending any model time.

const work = await mkdtemp(join(tmpdir(), "keepup-demo-"));
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({ viewport: SIZE, locale: "en-US", recordVideo: { dir: work, size: SIZE } });
const page = await context.newPage();
const started = Date.now();
const screen = page.frameLocator('[data-testid="preview"]');
const request = page.getByLabel("Request");
const waits: [number, number][] = [];

const now = () => (Date.now() - started) / 1000;
const pause = (seconds: number) => page.waitForTimeout(seconds * 1000);

/** A recording has no mouse pointer, so the page draws one and moves it before each click. */
async function glide(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error(`Nothing to point at: ${target}`);
  const at = { x: box.x + Math.min(box.width / 2, 160), y: box.y + box.height / 2 };
  await page.evaluate(({ x, y }) => {
    let pointer = document.getElementById("demo-pointer");
    if (!pointer) {
      pointer = document.body.appendChild(document.createElement("div"));
      pointer.id = "demo-pointer";
      pointer.style.cssText =
        "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:22px;height:22px;margin:-11px;" +
        "border-radius:50%;background:rgba(255,255,255,.45);border:2px solid #111;box-shadow:0 0 0 2px #fff;" +
        "transition:transform .55s cubic-bezier(.3,.7,.2,1);transform:translate(720px,500px)";
      pointer.getBoundingClientRect();
    }
    pointer.style.transform = `translate(${x}px,${y}px)`;
  }, at);
  await pause(0.75);
}

async function click(target: Locator) {
  await glide(target);
  await target.click();
}

async function ask(field: Locator, text: string) {
  await click(field);
  await field.pressSequentially(text, { delay: 28 });
  await pause(0.4);
  await field.press("Enter");
}

/** Waits for the screen to finish, and remembers the stretch so it can be played faster. */
async function drawn() {
  const from = now() + 2;
  const stop = page.getByRole("button", { name: "Stop", exact: true });
  await stop.waitFor({ timeout: 30_000 });
  await stop.waitFor({ state: "hidden", timeout: DRAWING });
  const failed = page.locator('[data-testid="notice"][data-kind="error"]');
  if (await failed.count()) throw new Error(`The model failed: ${await failed.innerText()}`);
  waits.push([from, now() - 0.5]);
  await pause(2);
}

await page.goto(base);
await page.getByLabel("Describe the screen you want").waitFor();
await pause(1.5);
await ask(page.getByLabel("Describe the screen you want"), "A landing page for a neighbourhood coffee roaster that delivers beans by bike");
await drawn();

const preview = await page.getByTestId("preview").boundingBox();
if (!preview) throw new Error("The preview did not appear.");
const scroll = async (by: number) => {
  await page.mouse.move(preview.x + preview.width / 2, preview.y + preview.height / 2);
  await page.mouse.wheel(0, by);
};
for (let step = 0; step < 6; step++) {
  await scroll(120);
  await pause(0.45);
}
await pause(1);
await scroll(-5000);
await pause(1.2);

await click(screen.locator("h1").first());
await pause(0.8);
await ask(request, "Make this headline shorter and punchier");
await drawn();
await page.keyboard.press("Escape");

await ask(request, "Add a second page about our beans");
await page.getByTestId("page").nth(1).waitFor({ timeout: DRAWING });
await drawn();
await click(page.getByTestId("page").nth(1));
await pause(2);
await click(page.getByTestId("page").first());
await pause(1.2);

await click(page.getByRole("button", { name: "Make it dark", exact: true }));
await pause(1.6);
await click(page.getByRole("button", { name: "Another colour", exact: true }));
await pause(1.6);

await click(page.getByRole("button", { name: "Code", exact: true }));
await pause(2.5);
await click(page.getByRole("button", { name: "Preview", exact: true }));
await click(page.getByRole("button", { name: "mobile" }));
await pause(2.5);
await click(page.getByRole("button", { name: "desktop" }));
await pause(1.2);

await click(page.getByRole("button", { name: "Share", exact: true }));
await pause(0.8);
await click(page.getByRole("button", { name: "Create a link" }));
await page.locator(".share-link input").waitFor({ timeout: 30_000 });
await pause(3);

const video = page.video();
if (!video) throw new Error("Chrome did not record.");
const end = now();
await page.getByRole("button", { name: "Stop sharing" }).click(); // after the last frame that is kept
await page.locator(".share-link input").waitFor({ state: "hidden" });
await context.close();
const raw = await video.path();
await browser.close();

// Cut the recording at the waits, speed those up, and join the pieces again.
const cuts = [0, ...waits.flat(), end];
const pieces = cuts.slice(0, -1).map((from, i) => ({ from, to: cuts[i + 1], speed: i % 2 ? FASTER : 1 })).filter((p) => p.to > p.from);
const filter = [
  `[0:v]split=${pieces.length}${pieces.map((_, i) => `[s${i}]`).join("")}`,
  ...pieces.map((p, i) => `[s${i}]trim=${p.from.toFixed(2)}:${p.to.toFixed(2)},setpts=(PTS-STARTPTS)/${p.speed}[p${i}]`),
  `${pieces.map((_, i) => `[p${i}]`).join("")}concat=n=${pieces.length},fps=25[v]`,
].join(";");

const mp4 = join(out, "keepup-demo.mp4");
ffmpeg("-i", raw, "-filter_complex", filter, "-map", "[v]", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-movflags", "+faststart", mp4);
// The README shows a GIF, because GitHub does not play a video file from the repository inline.
ffmpeg("-i", mp4, "-filter_complex", "fps=7,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", join(out, "keepup-demo.gif"));
await rm(work, { recursive: true, force: true });
