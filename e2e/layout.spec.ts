import type { Page } from "@playwright/test";
import { build, expect, say, screen, test } from "./helpers";

const frameWidth = (page: Page) => screen(page).locator("body").evaluate(() => window.innerWidth);
const railBox = (page: Page) => page.getByTestId("history").boundingBox();

async function dragTo(page: Page, name: string, x: number) {
  const box = (await page.getByRole("separator", { name }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await say_home(page);
});

async function say_home(page: Page) {
  await page.getByLabel("Describe the screen you want").fill("a pricing page");
  await page.getByLabel("Describe the screen you want").press("Enter");
  await expect(screen(page).getByRole("heading", { name: "Simple pricing" })).toBeVisible();
}

test("drags the screen to any width, over the preview, and resets", async ({ page }) => {
  await expect.poll(() => frameWidth(page)).toBe(1280);
  const canvas = (await page.getByTestId("canvas").boundingBox())!;
  const centre = canvas.x + canvas.width / 2;
  await dragTo(page, "Screen width, right edge", centre + 300);
  await expect.poll(() => frameWidth(page)).toBeGreaterThan(585);
  expect(await frameWidth(page)).toBeLessThan(615);
  await expect(page.getByRole("button", { name: "desktop" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("separator", { name: "Screen width, left edge" }).dblclick();
  await expect.poll(() => frameWidth(page)).toBe(1280);
});

test("widens and hides the history, and remembers it", async ({ page }) => {
  await dragTo(page, "History width", 340);
  await expect.poll(async () => Math.round((await railBox(page))!.width)).toBeGreaterThan(300);
  await dragTo(page, "History width", 10);
  await expect(page.getByTestId("history")).toBeHidden();
  await page.reload();
  await expect(page.getByRole("separator", { name: "History width" })).toBeVisible();
  await expect(page.getByTestId("history")).toBeHidden();
  await page.getByRole("separator", { name: "History width" }).press("ArrowRight");
  await expect(page.getByTestId("history")).toBeVisible();
});

test("smaller text changes every size", async ({ page }) => {
  await build(page, "a pricing page", "Simple pricing");
  const size = (selector: string) => screen(page).locator(selector).first().evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
  const [title, body] = [await size("h1"), await size("body")];
  await say(page, "make text smaller");
  await expect.poll(() => size("h1")).toBeCloseTo(title * 0.9, 0);
  expect(await size("body")).toBeCloseTo(body * 0.9, 0);
});

test("on a phone the screen being made gets most of the window", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const canvas = (await page.getByTestId("canvas").boundingBox())!;
  expect(canvas.height).toBeGreaterThan(844 * 0.45);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
