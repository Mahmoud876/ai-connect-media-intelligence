import { test, expect, type Page } from "@playwright/test";
import { McpToolSource } from "@tensorpass/aiconnect";

async function capture(page: Page, name: string) {
  if (process.env.CAPTURE) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `docs/screenshots/${name}.png`, animations: "disabled" });
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Checking AI…")).toBeHidden();
});

test("source selection, focus mode, language and keyboard search", async ({ page }) => {
  await capture(page, "library");
  await page.getByRole("button", { name: "Hide navigation" }).click();
  await expect(page.getByRole("navigation")).toBeHidden();
  await page.getByRole("button", { name: "Show navigation" }).click();
  await page.getByRole("button", { name: "Save source" }).click();
  await page.getByRole("button", { name: "Saved 1" }).click();
  await expect(page.getByText("SL-101")).toBeVisible();
  await page.getByRole("button", { name: "All sources 16" }).click();
  await page.getByRole("button", { name: "Filter by language" }).click();
  await page.getByRole("menuitemradio", { name: "Arabic" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveAttribute("lang", "ar");
  await page.keyboard.press("/");
  await expect(page.getByPlaceholder("Search sources…")).toBeFocused();
  await page.keyboard.insertText("SL-106");
  await expect(page.getByText("00:21")).toBeVisible();
  await page.getByRole("button", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-aic-theme", "dark");
  await capture(page, "arabic-dark");
  await page.getByRole("button", { name: "Expand reader" }).click();
  await expect(page.getByRole("region", { name: "Source list" })).toBeHidden();
  await page.getByRole("button", { name: "Exit focus mode" }).click();
  await page.getByPlaceholder("Search sources…").fill("xyz-no-results");
  await page.getByRole("button", { name: "Show all sources" }).click();
  await expect(page.getByText("SL-101")).toBeVisible();
});

test("SDK panel and account picker open without a connected account", async ({ page }) => {
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(page.getByRole("dialog", { name: "Research assistant" })).toBeVisible();
  const reader = await page.getByRole("region", { name: "Source reader" }).boundingBox();
  const panel = await page.getByRole("dialog").boundingBox();
  expect(reader!.x + reader!.width).toBeLessThanOrEqual(panel!.x);
  await capture(page, "assistant");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Connect AI" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("tablet navigation, sort and topic filters", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 740 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Solar energy" }).click();
  await page.getByRole("button", { name: "Sort sources" }).click();
  await page.getByRole("menuitemradio", { name: "Oldest first" }).click();
  await expect(page.getByText("SL-114")).toBeVisible();
  await page.getByRole("button", { name: "Ask AI" }).click();
  await page.getByRole("button", { name: /Developer claims/ }).click();
  await expect(page.getByText("SL-114")).toBeVisible();
  await page.getByRole("button", { name: "Back to sources" }).click();
  await expect(page.getByRole("button", { name: /Developer claims/ })).toBeVisible();
});

test("mobile navigation and transcript", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Video transcripts 5" }).click();
  await page.getByRole("button", { name: /Inside the first week/ }).click();
  await expect(page.getByText("00:12")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBe(390);
  await capture(page, "mobile");
  await page.getByRole("button", { name: "Back to sources" }).click();
  await expect(page.getByRole("heading", { name: "Video transcripts", exact: true })).toBeVisible();
});

test("TensorPass client discovers and calls the running endpoint", async ({ baseURL }) => {
  const source = new McpToolSource(`${baseURL}/api/mcp`, "review", { announce: false });
  expect((await source.listTools()).map(tool => tool.name)).toEqual(["search_sources"]);
  const result = await source.callTool("search_sources", { query: "توقفت" });
  expect(JSON.stringify(result)).toContain("SL-108");
});
