import { build, expect, history, say, screen, send, stop, test } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Describe the screen you want").fill("a pricing page");
  await page.getByLabel("Describe the screen you want").press("Enter");
});

test("takes the next request while the screen is still being drawn", async ({ page }) => {
  await expect(stop(page)).toBeVisible();
  await expect(send(page)).toBeVisible();
  await say(page, "add testimonials");
  await expect(page.getByTestId("queued")).toContainText("add testimonials");
  await expect(page.getByLabel("Request")).toHaveValue("");
  await expect(screen(page).getByRole("heading", { name: "What people say" })).toBeVisible();
  await expect(screen(page).getByRole("heading", { name: "Simple pricing" })).toBeVisible();
  await expect(page.getByTestId("queued")).toHaveCount(0);
  await expect(history(page)).toHaveCount(3);
});

test("Enter queues too, and a waiting request can be removed", async ({ page }) => {
  await expect(stop(page)).toBeVisible();
  await page.getByLabel("Request").fill("add testimonials");
  await page.getByLabel("Request").press("Enter");
  await page.getByRole("button", { name: "Remove: add testimonials" }).click();
  await expect(stop(page)).toBeHidden();
  await expect(history(page)).toHaveCount(2);
});

test("darker and lighter change the theme at once", async ({ page }) => {
  await build(page, "make this a pricing page", "Simple pricing");
  const background = () => screen(page).locator("body").evaluate((node) => getComputedStyle(node).backgroundColor);
  await say(page, "make it darker pls");
  await expect.poll(background).toBe("rgb(14, 16, 20)");
  await say(page, "make it lighter");
  await expect.poll(background).toBe("rgb(250, 247, 240)");
});
