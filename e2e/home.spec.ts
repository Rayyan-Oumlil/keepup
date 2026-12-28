import { rm } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";
import type { Page } from "@playwright/test";
import { build, DATA, expect, openEmpty, screen, send, stop, test } from "./helpers";

const AXE = createRequire(join(process.cwd(), "package.json")).resolve("axe-core/axe.min.js");

const ask = (page: Page) => page.getByLabel("Describe the screen you want");
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Accessibility problems in the app's own pages. The designed screen has its own check. */
async function problems(page: Page) {
  await page.addScriptTag({ path: AXE });
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (root: Document, options: object) => Promise<{ violations: { id: string; nodes: { target: unknown }[] }[] }> } }).axe;
    const { violations } = await axe.run(document, { iframes: false, resultTypes: ["violations"] });
    return violations.map((v) => `${v.id}: ${v.nodes.map((n) => String(n.target)).join(", ")}`);
  });
}

test("builds a screen from the home page, and Back returns home", async ({ page }) => {
  await page.goto("/");
  await ask(page).fill("a sign in screen for a banking app");
  await page.getByRole("button", { name: "Create" }).click();
  await expect(screen(page).getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page.getByTestId("project-name")).toHaveText("Sign in screen for a banking app");
  await expect(page).toHaveURL(/\?p=/);
  await expect(stop(page)).toBeHidden();

  await page.goBack();
  await expect(page.getByRole("button", { name: "Open Sign in screen for a banking app" }).first()).toBeVisible();
  await page.goForward();
  await expect(screen(page).getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("a chip builds at once, and the screen can be deleted from home", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Pricing page", exact: true }).click();
  await expect(screen(page).getByRole("button", { name: "Choose Team" })).toBeVisible();
  await expect(stop(page)).toBeHidden();
  await page.getByRole("button", { name: "Keepup home" }).click();

  const cards = page.getByTestId("recent").filter({ hasText: "Pricing page with three plans" });
  const card = cards.first();
  await expect(card).toBeVisible();
  // Its picture is drawn from the saved screen.
  await expect(card.frameLocator("iframe").getByRole("heading", { name: "Simple pricing" })).toBeAttached();
  const before = await cards.count();
  await card.getByRole("button", { name: /^Delete / }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(cards).toHaveCount(before - 1);
});

test("starts from pasted HTML", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start from your own HTML" }).click();
  await page.getByRole("textbox", { name: "HTML" }).fill("<main><h1>Pasted in</h1></main>");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await expect(screen(page).getByRole("heading", { name: "Pasted in" })).toBeVisible();
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
});

test("a first visit asks for a model, then builds what was asked", async ({ page }) => {
  await rm(join(DATA, "settings.json"), { force: true });
  await page.goto("/");
  await ask(page).fill("a sign in screen");
  await page.getByRole("button", { name: "Create" }).click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect(dialog.getByLabel("Provider")).toHaveValue("claude-code");
  await dialog.getByLabel("Provider").selectOption("demo");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(screen(page).getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("says so when the address names a screen that does not exist", async ({ page, errors }) => {
  await page.goto("/?p=not-a-screen");
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toBeVisible();
  await expect(ask(page)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  // The browser reports the missing project; that is the point of this test.
  errors.length = 0;
});

test("plays the demonstration, pauses it, and stands still with reduced motion", async ({ page }) => {
  await page.goto("/");
  const demo = page.getByRole("region", { name: /Demonstration/ });
  await demo.getByRole("button", { name: "Pause" }).click();
  await expect(demo.getByRole("button", { name: "Play" })).toBeVisible();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(demo.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(demo).toContainText("Now");
});

test("has no accessibility problems", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(ask(page)).toBeVisible();
  expect(await problems(page)).toEqual([]);

  await openEmpty(page, "accessibility");
  await build(page, "a sign in screen", "Welcome back");
  expect(await problems(page)).toEqual([]);
  await page.getByRole("button", { name: "Code", exact: true }).click();
  expect(await problems(page)).toEqual([]);
  await page.getByTestId("model").click();
  expect(await problems(page)).toEqual([]);
});

test("fits a phone without sideways scrolling, and the dock does not cover the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(ask(page)).toBeVisible();
  expect(await sideways(page)).toBe(0);

  await openEmpty(page, "phone");
  await build(page, "a pricing page", "Simple pricing");
  expect(await sideways(page)).toBe(0);
  const canvas = (await page.getByTestId("canvas").boundingBox())!;
  const dock = (await page.getByLabel("Request").boundingBox())!;
  expect(canvas.y + canvas.height).toBeLessThan(dock.y);
  expect(canvas.height).toBeGreaterThan(300);
});
