import type { Page } from "@playwright/test";
import { build, expect, height, history, openEmpty, say, screen, send, targets, test } from "./helpers";

test.beforeEach(async ({ page }, info) => {
  await openEmpty(page, info.title);
  await build(page, "a pricing page", "Simple pricing");
});

const button = (page: Page, name: string) => screen(page).getByRole("button", { name });
const heading = (page: Page) => screen(page).getByRole("heading", { name: "Simple pricing" });

async function pinHeadingAndPro(page: Page) {
  await heading(page).click();
  await button(page, "Choose Pro").click({ modifiers: ["Shift"] });
  await expect(targets(page)).toHaveCount(2);
}

test("keeps the field and Send on one line with several parts pinned", async ({ page }) => {
  await pinHeadingAndPro(page);
  const middle = async (box: Promise<{ y: number; height: number } | null>) => {
    const { y, height } = (await box)!;
    return y + height / 2;
  };
  const field = await middle(page.getByLabel("Request").boundingBox());
  expect(Math.abs((await middle(send(page).boundingBox())) - field)).toBeLessThan(4);
  expect(await middle(targets(page).first().boundingBox())).toBeLessThan(field - 20);
});

test("lets the model change several pinned parts and nothing else", async ({ page }) => {
  await pinHeadingAndPro(page);
  await expect(screen(page).locator("[data-outline]")).toHaveCount(2);
  await expect(screen(page).locator("[data-outline]").nth(1)).toHaveText("2");
  await say(page, "make them friendlier");
  await expect(screen(page).locator(".ring-2")).toHaveCount(2);
  await expect(screen(page).locator("h1.ring-2")).toHaveCount(1);
  // One sentence is one step, and the parts stay pinned for the next one.
  await expect(history(page)).toHaveCount(3);
  await expect(targets(page)).toHaveCount(2);
});

test("pins with plain clicks while Pin more is on, and lets one go", async ({ page }) => {
  await page.getByRole("button", { name: "Pin more", exact: true }).click();
  await button(page, "Choose Pro").click();
  await button(page, "Choose Team").click();
  await expect(targets(page)).toHaveCount(2);
  const pro = await height(button(page, "Choose Pro"));
  await page.getByRole("button", { name: "Make these bigger", exact: true }).click();
  await expect.poll(() => height(button(page, "Choose Pro"))).toBeGreaterThan(pro);

  await targets(page).first().click();
  await expect(targets(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(targets(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Pin more", exact: true })).toHaveAttribute("aria-pressed", "false");
});
