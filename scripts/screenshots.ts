// Takes the pictures in the README, with the model saved in Settings (uses your plan or costs money).
// Start the app on an empty data folder, then: tsx scripts/screenshots.ts <baseUrl> <outDir>
import { chromium } from "@playwright/test";

const [base = "http://127.0.0.1:3218", out = "docs/screenshots"] = process.argv.slice(2);
const DRAWING = 240_000;
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const screen = page.frameLocator('[data-testid="preview"]');

const shot = async (name: string) => {
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${name}.png` });
};

async function create(prompt: string) {
  await page.goto(base);
  await page.getByLabel("Describe the screen you want").fill(prompt);
  await page.getByLabel("Describe the screen you want").press("Enter");
  await page.getByTestId("history").getByRole("button").nth(1).waitFor({ timeout: DRAWING });
  await page.getByTestId("save-state").filter({ hasText: /^Saved$/ }).waitFor();
}

await create("A landing page for a neighbourhood coffee roaster that delivers beans by bike");
await create("A sales dashboard for a small online shop: revenue, orders, top products, recent orders");
await shot("02-studio");

await screen.locator("h1, h2").first().click();
await screen.locator("button, a").filter({ hasText: /\w/ }).first().click({ modifiers: ["Shift"] });
await shot("03-pins");
await page.keyboard.press("Escape");

await page.getByRole("button", { name: "Code", exact: true }).click();
await shot("04-code");
await page.getByRole("button", { name: "Preview", exact: true }).click();

await page.getByRole("button", { name: "mobile" }).click();
await shot("05-widths");

await page.goto(base);
await page.getByRole("heading", { name: "Your screens" }).waitFor();
await shot("01-home");

await browser.close();
