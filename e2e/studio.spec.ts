import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { build, DATA, DEMO, expect, height, history, openEmpty, say, screen, send, stop, style, targets, test } from "./helpers";

test.beforeEach(async ({ page }, info) => {
  await openEmpty(page, info.title);
});

const exportMenu = (page: Page) => page.getByText("Export", { exact: true }).click();

async function importHtml(page: Page, html: string) {
  await exportMenu(page);
  await page.getByRole("button", { name: "Import HTML…" }).click();
  await page.getByRole("textbox", { name: "HTML" }).fill(html);
  await page.getByRole("button", { name: "Import", exact: true }).click();
}

test("streams a styled screen progressively", async ({ page }) => {
  await page.getByRole("button", { name: /pricing page/ }).click();
  await expect(screen(page).getByRole("heading", { name: "Simple pricing" })).toBeVisible();
  // The last button arrives after the first heading.
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  await expect(screen(page).getByRole("button", { name: "Choose Team" })).toBeVisible();
  await expect(stop(page)).toBeHidden();
  // Tailwind compiled inside the frame and the theme tokens resolve.
  await expect.poll(() => style(page, "h1", "font-size")).toBe("48px");
  expect(await style(page, "h1", "font-family")).toContain("Fraunces");
  await expect.poll(() => style(page, "button.bg-primary", "background-color")).toBe("rgb(31, 92, 69)");
  await expect(screen(page).locator("[data-icon] svg").first()).toBeAttached();
  await expect.poll(() => screen(page).locator("body").evaluate(() => document.fonts.check("700 40px 'Fraunces Variable'"))).toBe(true);
});

test("keeps model markup away from the app and the network", async ({ page, errors }) => {
  await build(page, "a sign in screen", "Welcome back");
  const probe = await screen(page).locator("body").evaluate(async () => {
    let parentRead = "blocked";
    try {
      parentRead = String(window.parent.document.title);
    } catch {}
    const fetched = await fetch("/api/settings").then(() => "reached", () => "blocked");
    return { origin: window.origin, parentRead, fetched };
  });
  expect(probe).toEqual({ origin: "null", parentRead: "blocked", fetched: "blocked" });
  // The refused request is reported by the browser; that is the point of this test.
  errors.length = 0;
});

test("click an element, change only it, undo", async ({ page }) => {
  await build(page, "a pricing page", "Simple pricing");
  const pro = screen(page).getByRole("button", { name: "Choose Pro" });
  const starter = screen(page).getByRole("button", { name: "Choose Starter" });
  const before = { pro: await height(pro), starter: await height(starter) };

  await pro.click();
  await expect(targets(page)).toContainText("Button “Choose Pro”");
  await expect(screen(page).locator("[data-outline]")).toHaveCount(1);
  await page.getByRole("button", { name: "Bigger", exact: true }).click();
  await expect.poll(() => height(pro)).toBeGreaterThan(before.pro);
  expect(await height(starter)).toBe(before.starter);

  await say(page, "make it friendlier");
  await expect(screen(page).locator("button.ring-2")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => height(pro)).toBe(before.pro);
  await expect(history(page)).toHaveCount(4);
});

test("navigates the selection with the keyboard and clears it", async ({ page }) => {
  await build(page, "a pricing page", "Simple pricing");
  await screen(page).getByRole("button", { name: "Choose Team" }).click();
  await page.keyboard.press("ArrowUp");
  await expect(targets(page)).toContainText("Block");
  await page.keyboard.press("Escape");
  await expect(targets(page)).toHaveCount(0);
});

test("asks the model to rewrite only the selection, and to add a section", async ({ page }) => {
  await build(page, "a pricing page", "Simple pricing");
  await screen(page).getByRole("heading", { name: "Simple pricing" }).click();
  await say(page, "make it friendlier");
  await expect(screen(page).locator("h1.ring-2")).toHaveCount(1);
  await expect(screen(page).locator(".ring-2")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await say(page, "add testimonials");
  await expect(screen(page).getByRole("heading", { name: "What people say" })).toBeVisible();
  await expect(screen(page).getByRole("heading", { name: "Simple pricing" })).toBeVisible();
});

test("scrolls to a part that was added out of sight", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 620 });
  await build(page, "a pricing page", "Simple pricing");
  await say(page, "add testimonials");
  await expect(screen(page).getByRole("heading", { name: "What people say" })).toBeInViewport();
});

test("says it is drawing while the reply arrives", async ({ page }) => {
  await say(page, "a pricing page");
  await expect(page.getByTestId("notice")).toContainText("Drawing");
  await expect(stop(page)).toBeHidden();
  await expect(page.getByTestId("notice")).not.toContainText("Drawing");
});

test("changes theme, colour and width", async ({ page }) => {
  await build(page, "a pricing page", "Simple pricing");
  await page.getByText("Style", { exact: true }).click();
  await page.getByLabel("Theme").selectOption("ink");
  await expect.poll(() => style(page, "body", "background-color")).toBe("rgb(14, 16, 20)");
  await page.keyboard.press("Escape");
  await say(page, "make it blue");
  await expect.poll(() => style(page, "button.bg-primary", "background-color")).toBe("rgb(37, 99, 235)");

  const columns = () => style(page, ".grid", "grid-template-columns");
  expect((await columns()).split(" ")).toHaveLength(3);
  await page.getByRole("button", { name: "mobile", exact: true }).click();
  await expect.poll(async () => (await columns()).split(" ").length).toBe(1);
});

test("restyles with one press, without a model", async ({ page }) => {
  await build(page, "a pricing page", "Simple pricing");
  await page.getByRole("button", { name: "Make it dark", exact: true }).click();
  await expect.poll(() => style(page, "body", "background-color")).toBe("rgb(14, 16, 20)");
  await expect(history(page)).toHaveCount(3);
  await page.getByRole("button", { name: "Make it light", exact: true }).click();
  await expect.poll(() => style(page, "body", "background-color")).toBe("rgb(250, 247, 240)");
});

test("shows the React code of the screen and of one part", async ({ page }) => {
  await build(page, "a pricing page", "Simple pricing");
  await page.getByRole("button", { name: "Code", exact: true }).click();
  await expect(page.getByTestId("code")).toContainText("export default function Screen()");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await screen(page).getByRole("heading", { name: "Simple pricing" }).click();
  await page.getByRole("button", { name: "Code", exact: true }).click();
  await expect(page.getByTestId("code")).toContainText("export default function Component()");
  await expect(page.getByTestId("code")).not.toContainText("Choose Team");
});

test("checks the screen for accessibility and overflow", async ({ page }) => {
  await build(page, "a sign in screen", "Welcome back");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByTestId("checks")).toContainText("No problems found");

  await importHtml(page, '<main class="p-4"><h1>Broken</h1><img><input><div style="width: 3000px">wide</div></main>');
  await expect(screen(page).getByRole("heading", { name: "Broken" })).toBeVisible();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByTestId("checks")).toContainText("wider than");
  await expect(page.getByTestId("checks")).toContainText("A picture has no description");
  await expect(page.getByRole("button", { name: "Fix with AI", exact: true })).toBeVisible();
});

test("imports markup without its scripts", async ({ page }) => {
  await importHtml(page, '<div className="p-8" onclick="alert(1)"><h1>Mine</h1><script>alert(1)</script><a href="javascript:alert(1)">x</a></div>');
  await expect(screen(page).getByRole("heading", { name: "Mine" })).toBeVisible();
  await expect(screen(page).locator("#app script, #app [onclick], #app a[href]")).toHaveCount(0);
  await expect(screen(page).locator("#app div.p-8")).toHaveCount(1);
});

test("exports code: copy, download and write to a folder", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const target = join(DATA, "my-app");
  await mkdir(target, { recursive: true });
  await page.request.post("/api/settings", { data: { ...DEMO, exportDir: target } });
  await page.reload();
  await build(page, "a sign in screen", "Welcome back");

  await exportMenu(page);
  await page.getByRole("button", { name: "Copy React code" }).click();
  await expect(page.getByTestId("notice")).toContainText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("export default function Screen()");

  await exportMenu(page);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download project (.zip)" }).click()]);
  const zip = unzipSync(new Uint8Array(await readFile(await download.path())));
  expect(strFromU8(zip["src/components/Content.tsx"])).toContain("Welcome back");

  await exportMenu(page);
  await page.getByRole("button", { name: "Write to folder" }).click();
  await expect(page.getByTestId("notice")).toContainText("Wrote");
  const written = join(target, "exports-code-copy-download-and-write-to-a-folder");
  expect(await readFile(join(written, "Screen.tsx"), "utf8")).toContain("Generated by Keepup");
});

test("saves the screen and its history, then renames and deletes it", async ({ page }, info) => {
  await build(page, "a sign in screen", "Welcome back");
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
  await page.reload();
  await expect(screen(page).getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(history(page)).toHaveCount(2);

  await page.getByRole("button", { name: "New screen", exact: true }).click();
  await page.getByRole("button", { name: `Open ${info.title}` }).click();
  await expect(history(page)).toHaveCount(2);

  await page.getByTestId("project-name").click();
  const rename = page.getByRole("dialog", { name: "Rename" });
  await rename.getByLabel("Project name").fill("Renamed screen");
  await rename.getByRole("button", { name: "Rename", exact: true }).click();
  await expect(page.getByTestId("project-name")).toHaveText("Renamed screen");

  await page.getByLabel("Screen options").click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Say it.");
  await expect(page.getByRole("button", { name: "Open Renamed screen" })).toHaveCount(0);
});

test("stop keeps what has arrived", async ({ page }) => {
  await say(page, "a pricing page");
  await expect(screen(page).getByRole("heading", { name: "Simple pricing" })).toBeVisible();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(screen(page).getByRole("heading", { name: "Simple pricing" })).toBeVisible();
  await expect(history(page)).toHaveCount(2);
});

test("keeps a half-drawn screen when you leave it", async ({ page }, info) => {
  await say(page, "a pricing page");
  await expect(screen(page).getByRole("heading", { name: "Simple pricing" })).toBeVisible();
  await page.getByRole("button", { name: "Keepup home", exact: true }).click();
  await page.getByRole("button", { name: `Open ${info.title}` }).click();
  await expect(history(page)).toHaveCount(2);
  await expect(screen(page).getByRole("heading", { name: "Simple pricing" })).toBeVisible();
});

test("does not let an older window overwrite a newer one", async ({ page, context }) => {
  const older = await context.newPage();
  await older.goto(page.url());
  await expect(older.getByLabel("Request")).toBeVisible();

  await build(page, "a sign in screen", "Welcome back");
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
  await build(older, "a pricing page", "Simple pricing");
  await expect(older.getByTestId("save-state")).toHaveText("Not saved");
  await expect(older.getByTestId("notice")).toContainText("changed in another window");

  await page.reload();
  await expect(screen(page).getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await older.close();
});

test("forgets what you pointed at once the pointer leaves the preview", async ({ page }) => {
  await build(page, "a sign in screen", "Welcome back");
  await screen(page).getByRole("heading", { name: "Welcome back" }).hover();
  await expect(screen(page).locator("[data-outline]")).toHaveCount(1);
  await page.getByLabel("Request").hover();
  await expect(screen(page).locator("[data-outline]")).toHaveCount(0);
});

test("says so when the demo model cannot help, and offers another try", async ({ page }) => {
  await build(page, "a sign in screen", "Welcome back");
  await say(page, "translate my thesis");
  await expect(page.getByTestId("notice")).toContainText("demo model only knows");
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
});

test("takes an API key and never sends it back", async ({ page }) => {
  await page.getByTestId("model").click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await dialog.getByLabel("Provider").selectOption("anthropic");
  await expect(dialog.getByLabel("Model for new screens")).toHaveValue("claude-opus-5-6");
  await dialog.getByLabel("API key").fill("sk-ant-test-0000000000");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("model")).toHaveText("claude-opus-5-6");
  const seen = await page.evaluate(() => fetch("/api/settings").then((r) => r.text()));
  expect(seen).not.toContain("sk-ant-test");
  expect(await page.content()).not.toContain("sk-ant-test");
});

test("refuses other host names", async ({ request }) => {
  const reply = await request.get("/api/settings", { headers: { host: "evil.test" } });
  expect(reply.status()).toBe(403);
});

test("a real click lands on the right element when the preview is scaled down", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await build(page, "a pricing page", "Simple pricing");
  const button = screen(page).getByRole("button", { name: "Choose Team" });
  await button.scrollIntoViewIfNeeded();
  // Where the button is inside the frame, then scaled into the window.
  const inside = await button.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, width: window.innerWidth };
  });
  const frame = (await page.getByTestId("preview").boundingBox())!;
  const scale = frame.width / inside.width;
  expect(scale).toBeLessThan(0.8);
  await page.mouse.click(frame.x + inside.x * scale, frame.y + inside.y * scale);
  await expect(targets(page)).toContainText("Button “Choose Team”");
});

test("drafts while you are still speaking, then keeps the draft", async ({ page }) => {
  await build(page, "a pricing page", "Simple pricing");
  // A scripted stand-in for the browser's speech recognition.
  await page.addInitScript(() => {
    class FakeRecognition {
      onresult: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        const emit = (transcript: string, isFinal: boolean) =>
          this.onresult?.({ results: [Object.assign([{ transcript }], { isFinal })] });
        setTimeout(() => emit("make it dark", false), 100);
        setTimeout(() => emit("make it dark", true), 2500);
        setTimeout(() => this.onend?.(), 2600);
      }
      stop() {}
      abort() {}
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition });
  });
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
  await page.reload();
  await expect(screen(page).getByRole("heading", { name: "Simple pricing" })).toBeVisible();
  await page.getByRole("button", { name: "Mic", exact: true }).click();
  // Visible while still "speaking", before anything is recorded.
  await expect.poll(() => style(page, "body", "background-color"), { timeout: 2000 }).toBe("rgb(14, 16, 20)");
  await expect(history(page)).toHaveCount(2);
  await expect(history(page)).toHaveCount(3);
});

test("attaches a picture as a reference", async ({ page }) => {
  const picture = await page.screenshot();
  await page.locator('input[type="file"]').setInputFiles({ name: "ref.png", mimeType: "image/png", buffer: picture });
  await expect(page.getByAltText("Reference 1")).toBeVisible();
  const [request] = await Promise.all([page.waitForRequest("**/api/generate"), send(page).click()]);
  const body = request.postDataJSON();
  expect(body.images[0].mediaType).toBe("image/jpeg");
  expect(body.utterance).toBe("Build the screen in this picture");
  await expect(page.getByAltText("Reference 1")).toHaveCount(0);
  await expect(stop(page)).toBeHidden();
});

test("lets you use the screen in Try it mode", async ({ page }) => {
  await build(page, "a sign in screen", "Welcome back");
  await page.getByRole("button", { name: "Try it", exact: true }).click();
  await screen(page).getByLabel("Email").fill("me@example.com");
  await expect(screen(page).getByLabel("Email")).toHaveValue("me@example.com");
  await screen(page).getByRole("button", { name: "Sign in" }).click();
  await expect(targets(page)).toHaveCount(0);
});
