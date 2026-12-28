import { resolve } from "node:path";
import { test as base, expect, type Locator, type Page } from "@playwright/test";

export const DATA = resolve(".e2e-data");
export const DEMO = { provider: "demo", designModel: "scripted", editModel: "scripted" };

export const screen = (page: Page) => page.frameLocator('[data-testid="preview"]');
export const history = (page: Page) => page.getByTestId("history").getByRole("button");
export const targets = (page: Page) => page.getByTestId("target");
export const send = (page: Page) => page.getByRole("button", { name: "Send", exact: true });
export const stop = (page: Page) => page.getByRole("button", { name: "Stop", exact: true });
export const style = (page: Page, selector: string, property: string) =>
  screen(page).locator(selector).first().evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);
export const height = async (locator: Locator) => (await locator.boundingBox())!.height;

export async function say(page: Page, text: string) {
  await page.getByLabel("Request").fill(text);
  await send(page).click();
}

export async function build(page: Page, prompt: string, heading: string) {
  await say(page, prompt);
  await expect(screen(page).getByRole("heading", { name: heading })).toBeVisible();
  await expect(stop(page)).toBeHidden();
}

/** Every test uses the demo model and fails on any error the browser reports. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page, request }, use) => {
      await request.post("/api/settings", { data: DEMO });
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

/** Opens the studio on a new, empty project named after the test. */
export async function openEmpty(page: Page, name: string): Promise<string> {
  const created = await page.request.post("/api/projects", { data: { name: name.slice(0, 80) } });
  const { project } = await created.json();
  await page.goto(`/?p=${project.id}`);
  await expect(page.getByLabel("Request")).toBeVisible();
  return project.id;
}

export { expect };
