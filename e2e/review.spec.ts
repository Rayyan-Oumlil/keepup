import type { Page } from "@playwright/test";
import { build, expect, openEmpty, screen, targets, test } from "./helpers";

const home = (page: Page) => page.getByRole("button", { name: "Keepup home", exact: true }).click();
/** True when closing the tab now would ask first. */
const warns = (page: Page) => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));

test.beforeEach(async ({ page }, info) => {
  await openEmpty(page, info.title);
});

test("Escape closes an open menu and does nothing else", async ({ page }) => {
  await build(page, "a pricing page", "Simple pricing");
  await screen(page).getByRole("heading", { name: "Simple pricing" }).click();
  await expect(targets(page)).toHaveCount(1);
  await page.getByText("Style", { exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Theme")).toBeHidden();
  await expect(targets(page)).toHaveCount(1);
  await expect(page.locator("summary").filter({ hasText: "Style" })).toBeFocused();
});

test("a dialog starts on its first field, and a deletion on the safe answer", async ({ page }) => {
  await page.getByLabel("Screen options").click();
  await page.getByRole("button", { name: "Rename" }).click();
  await expect(page.getByLabel("Project name")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.getByLabel("Screen options").click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("button", { name: "Keep it" })).toBeFocused();
});

test("a dialog gives the focus back when it closes", async ({ page }) => {
  await page.getByTestId("project-name").click();
  await page.getByRole("dialog", { name: "Rename" }).getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByTestId("project-name")).toBeFocused();
});

test("the preview under the code view cannot be reached by keyboard", async ({ page }) => {
  await build(page, "a sign in screen", "Welcome back");
  await page.getByRole("button", { name: "Code", exact: true }).click();
  await expect(page.locator("[inert] [data-testid=preview]")).toHaveCount(1);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.locator("[inert] [data-testid=preview]")).toHaveCount(0);
});

test("a screen undone to blank is still on the home page", async ({ page }, info) => {
  await build(page, "a sign in screen", "Welcome back");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
  await home(page);
  await expect(page.getByRole("button", { name: `Open ${info.title}` })).toBeVisible();
});

test("still warns about unsaved changes after leaving the screen", async ({ page, errors }) => {
  await page.route("**/api/projects/*", (route) => (route.request().method() === "PUT" ? route.abort() : route.continue()));
  await build(page, "a sign in screen", "Welcome back");
  await expect.poll(() => warns(page)).toBe(true);
  await home(page);
  await expect(page.getByLabel("Describe the screen you want")).toBeVisible();
  expect(await warns(page)).toBe(true);
  // The browser reports the refused writes; that is the point of this test.
  errors.length = 0;
});

test("keeps a picture attached while the home microphone is listening", async ({ page }) => {
  await page.addInitScript(() => {
    class FakeRecognition {
      onresult: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        setTimeout(() => {
          this.onresult?.({ results: [Object.assign([{ transcript: "a sign in screen" }], { isFinal: true })] });
          this.onend?.();
        }, 1500);
      }
      stop() {}
      abort() {}
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition });
  });
  const picture = await page.screenshot();
  await page.goto("/");
  const [request] = await Promise.all([
    page.waitForRequest("**/api/generate"),
    (async () => {
      await page.getByRole("button", { name: "Say it out loud" }).click();
      await page.locator('input[type="file"]').setInputFiles({ name: "ref.png", mimeType: "image/png", buffer: picture });
      await expect(page.getByAltText("Reference 1")).toBeVisible();
    })(),
  ]);
  expect(request.postDataJSON().images).toHaveLength(1);
  await expect(screen(page).getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("pasting words with a picture keeps the words", async ({ page }) => {
  await page.goto("/");
  const field = page.getByLabel("Describe the screen you want");
  await expect(field).toBeVisible();
  const prevented = await field.evaluate(async (node) => {
    const bytes = await (await fetch("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")).blob();
    const data = new DataTransfer();
    data.items.add(new File([bytes], "a.png", { type: "image/png" }));
    data.items.add("like this one", "text/plain");
    return !node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  expect(prevented).toBe(false);
  await expect(page.getByAltText("Reference 1")).toBeVisible();
});
