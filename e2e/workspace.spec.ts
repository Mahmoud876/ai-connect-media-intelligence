import { test, expect, type Page } from "@playwright/test";
import { McpToolSource } from "@tensorpass/aiconnect";

async function capture(page: Page, name: string) {
  if (process.env.CAPTURE) {
    await expect(page.getByText("Checking AI…")).toBeHidden();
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
  await expect(page.getByText("SL-101", { exact: true })).toBeVisible();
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
  await expect(page.getByText("SL-101", { exact: true })).toBeVisible();
});

test("SDK panel and account picker open without a connected account", async ({ page }) => {
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(page.getByRole("dialog", { name: "Research assistant" })).toBeVisible();
  const reader = await page.getByRole("region", { name: "Source reader" }).boundingBox();
  const panel = await page.getByRole("dialog").boundingBox();
  expect(reader!.x + reader!.width).toBeLessThanOrEqual(panel!.x);
  await expect(page.getByText("16 sources", { exact: true })).toBeVisible();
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
  await expect(page.getByText("SL-114", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ask AI" }).click();
  await page.getByRole("button", { name: /Developer claims/ }).click();
  await expect(page.getByText("SL-114", { exact: true })).toBeVisible();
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
  expect((await source.listTools()).map(tool => tool.name)).toEqual([
    "search_sources", "get_source", "get_transcript", "get_transcript_segment",
    "compare_sources", "get_timeline", "get_statistics",
  ]);
  const result = await source.callTool("search_sources", { query: "توقفت" });
  expect(JSON.stringify(result)).toContain("SL-108");
  for (const [name, args, expected] of [
    ["get_source", { sourceId: "SL-103" }, "٩٠ ميغاواط"],
    ["get_transcript", { sourceId: "SL-106" }, "سليم عادل"],
    ["get_transcript_segment", { sourceId: "SL-102", timestamp: "00:12" }, "six open"],
    ["compare_sources", { sourceIds: ["SL-101", "SL-105"] }, "All eight"],
    ["get_timeline", { query: "سوق الشرق" }, "publication_date"],
    ["get_statistics", {}, "byLanguage"],
  ] as const) {
    const raw = await source.callTool(name, args);
    expect(raw).toContain(expected);
  }
});

test("the SDK panel binds tool requests and prompts to live research scope", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", request => {
    if (request.url().includes("/api/mcp?scoped=1") && request.postDataJSON()?.method === "tools/call") {
      calls.push(request.headers()["x-signallens-scope"]);
    }
  });
  await page.getByRole("checkbox", { name: /Select SL-101/ }).check();
  await page.getByRole("checkbox", { name: /Select SL-108/ }).check();
  await page.getByRole("button", { name: "Selected 2" }).click();
  const scope = page.getByRole("combobox", { name: "Research scope" });
  await scope.selectOption("selected");
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(page.getByText("2 sources", { exact: true })).toBeVisible();
  expect(JSON.parse(calls.at(-1)!)).toEqual({ mode: "selected", ids: ["SL-101", "SL-108"] });
  await expect(page.getByText("Compare selected sources.")).toBeVisible();
  await expect(page.getByText("Compare Arabic and English coverage.")).toBeVisible();
  await capture(page, "scoped-research");
  const composer = page.getByPlaceholder("Ask about a source or topic…");
  await composer.fill("A draft for two sources");
  await page.getByRole("checkbox", { name: /Select SL-108/ }).click();
  await expect(page.getByText("1 source", { exact: true })).toBeVisible();
  await expect(composer).toHaveValue("");
  await expect(page.getByText("Compare selected sources.")).toBeHidden();
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(page.getByText("0 sources", { exact: true })).toBeVisible();
  await expect(page.getByText("Select sources in the library to begin.")).toBeVisible();
  await page.getByRole("button", { name: "Show all sources" }).click();
  await scope.selectOption("current");
  await expect(page.getByText("Summarize this source (SL-101).")).toBeVisible();
  await page.getByRole("button", { name: /Inside the first week/ }).click();
  await expect(page.getByText("Summarize this source (SL-102).")).toBeVisible();
  await expect(page.getByText("1 source", { exact: true })).toBeVisible();
  expect(JSON.parse(calls.at(-1)!)).toEqual({ mode: "current", ids: ["SL-102"] });
  await scope.selectOption("library");
  await expect(page.getByText("16 sources", { exact: true })).toBeVisible();
  expect(JSON.parse(calls.at(-1)!)).toEqual({ mode: "library" });
});

test("checked citations open hidden passages without resetting selection or the SDK draft", async ({ page }) => {
  await page.getByRole("checkbox", { name: /Select SL-101/ }).check();
  await page.getByRole("checkbox", { name: /Select SL-102/ }).check();
  await page.getByPlaceholder("Search sources…").fill("SL-101");
  const scope = page.getByRole("combobox", { name: "Research scope" });
  await scope.selectOption("selected");
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(page.getByText("2 sources", { exact: true })).toBeVisible();
  const composer = page.getByPlaceholder("Ask about a source or topic…");
  await composer.fill("Compare the two reports.");
  await page.getByText("Check a citation").click();
  const input = page.getByLabel("Passage citation");
  await input.fill("[SL-108 §1]");
  await expect(page.getByText(/Source unavailable in this scope/)).toBeVisible();
  await expect(page.locator(".citation-preview")).toHaveCount(0);
  await input.fill("[SL-102 00:11 | Nadia Saleh]");
  await expect(page.getByText(/No matching paragraph/)).toBeVisible();
  await input.fill('[SL-102 00:12 | Nadia Saleh | "eight open"]');
  await expect(page.getByText(/Quotation differs/)).toBeVisible();
  await input.fill('[SL-102 00:12 | Nadia Saleh | "six open stations"]');
  await expect(page.getByText(/Quote matched/)).toBeVisible();
  await input.press("Tab");
  await expect(page.getByRole("button", { name: /SL-102 00:12/ })).toBeFocused();
  await page.keyboard.press("Enter");
  const cited = page.locator("[data-cited=true]");
  await expect(cited).toBeFocused();
  await expect(cited).toContainText("We counted six open stations.");
  await expect(page).toHaveURL(/source=SL-102/);
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(2);
  await expect(composer).toHaveValue("Compare the two reports.");
  await capture(page, "citation");
  await input.fill("[SL-101 §2]");
  await page.getByRole("button", { name: /SL-101 §2/ }).click();
  await expect(cited).toContainText("passed through East Market");
  await page.goBack();
  await expect(cited).toHaveCount(0);
  await expect(composer).toHaveValue("Compare the two reports.");
  await scope.selectOption("current");
  await expect(composer).toHaveValue("");
  await expect(input).toHaveValue("");
});

test("Arabic evidence opens on mobile and returns to the same chat draft", async ({ page }) => {
  await page.getByRole("button", { name: "Dark mode" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Ask AI" }).click();
  const composer = page.getByPlaceholder("Ask about a source or topic…");
  await composer.fill("ما النتيجة؟");
  await page.getByText("Check a citation").click();
  await page.getByLabel("Passage citation").fill("[SL-106 00:08 | سليم عادل]");
  await page.getByRole("button", { name: /SL-106 00:08/ }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const cited = page.locator("[dir=rtl] [data-cited=true]");
  await expect(cited).toContainText("ثلاثة في المئة");
  await expect(cited).toBeInViewport();
  await expect(cited).toBeFocused();
  await capture(page, "mobile-evidence");
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(composer).toHaveValue("ما النتيجة؟");
});

test("mobile scope control follows a bilingual search and a new tab starts independently", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByPlaceholder("Search sources…").fill("بسوق الشرق");
  await expect(page.getByRole("checkbox", { name: /Select SL-/ })).toHaveCount(4);
  await page.getByRole("button", { name: /محطتان خارج/ }).click();
  await page.getByRole("button", { name: "Ask AI" }).click();
  await page.getByRole("combobox", { name: "Research scope" }).selectOption("current");
  await expect(page.getByText("Summarize this source (SL-108).")).toBeVisible();
  await expect(page.getByText("1 source", { exact: true })).toBeVisible();
  await capture(page, "mobile-research");
  const other = await context.newPage();
  await other.goto("/");
  await other.getByRole("button", { name: "Ask AI" }).click();
  await expect(other.getByText("16 sources", { exact: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Research scope" })).toHaveValue("current");
  await other.close();
});

test("selection spans filters, saves in bulk and survives reload", async ({ page }) => {
  const check = (id: string) => page.getByRole("checkbox", { name: new RegExp("Select " + id) });
  await check("SL-101").check();
  await page.getByRole("button", { name: "Video transcripts 5" }).click();
  await page.getByRole("checkbox", { name: "Select all visible sources" }).check();
  await expect(page.getByText("6 selected · 5 visible")).toBeVisible();
  await page.getByRole("button", { name: "Save selected sources" }).click();
  await page.getByRole("button", { name: "Selected 6" }).click();
  // Removing a checkbox from this filtered view unmounts it immediately.
  await check("SL-115").click();
  await expect(check("SL-115")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Selected 5" })).toBeVisible();
  await page.getByRole("button", { name: /Inside the first week/ }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Selected", exact: true })).toBeVisible();
  await expect(page.getByText("SL-102", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Saved 6" })).toBeVisible();
  await expect(check("SL-102")).toBeChecked();
  await expect(check("SL-115")).toHaveCount(0);
  await capture(page, "selection");
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(page.getByText("Use the checkboxes to select sources.")).toBeVisible();
  await page.getByRole("button", { name: "Saved 6" }).click();
  await expect(check("SL-115")).not.toBeChecked();
});

test("copy a clean link, restore the reader on Back and Forward and handle missing IDs", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: /Inside the first week/ }).click();
  await expect(page).toHaveURL(/source=SL-102/);
  await page.getByRole("button", { name: /Water board reports/ }).click();
  await page.getByRole("button", { name: "Save source" }).click();
  await page.goBack();
  await expect(page.getByText("SL-102", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Saved 1" })).toBeVisible();
  await page.goForward();
  await expect(page.getByText("SL-104", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Copy source link" }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(`${baseURL}/?source=SL-104`);
  await page.getByPlaceholder("Search sources…").fill("SL-106");
  await page.reload();
  await expect(page.getByPlaceholder("Search sources…")).toHaveValue("SL-106");
  await page.goto(link);
  await expect(page.getByText("SL-104", { exact: true })).toBeVisible();
  await page.goto("/?source=SL-999");
  await expect(page.getByText(/Source not found/)).toBeVisible();
  await expect(page).toHaveURL("/");
});

test("keyboard search, list movement, selection and focus mode", async ({ page }) => {
  await page.keyboard.press("/");
  await page.keyboard.insertText("East Market");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const entry = page.getByRole("button", { name: /Inside the first week/ });
  await expect(entry).toBeFocused();
  await page.keyboard.press("x");
  await expect(page.getByRole("checkbox", { name: /Select SL-102/ })).toBeChecked();
  await page.keyboard.press("Enter");
  await expect(page.getByText("SL-102", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Expand reader" }).click();
  await page.keyboard.press("Escape");
  await expect(entry).toBeFocused();
});

test("storage failures keep the workspace usable", async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "signallens.workspace.v1") throw new DOMException("Quota exceeded", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await page.reload();
  await expect(page.getByText(/Storage unavailable/)).toBeVisible();
  await page.getByRole("button", { name: "Save source" }).click();
  await expect(page.getByRole("button", { name: "Saved 1" })).toBeVisible();
});

test("restores language, order, sidebar and focus preferences without stale filters on a shared link", async ({ page }) => {
  await page.getByRole("button", { name: "Hide navigation" }).click();
  await page.getByRole("button", { name: "Filter by language" }).click();
  await page.getByRole("menuitemradio", { name: "Arabic" }).click();
  await page.getByRole("button", { name: "Sort sources" }).click();
  await page.getByRole("menuitemradio", { name: "Oldest first" }).click();
  await page.getByRole("button", { name: "Expand reader" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Exit focus mode" })).toBeVisible();
  await expect(page.getByText("SL-116", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Exit focus mode" }).click();
  await expect(page.getByRole("button", { name: "Show navigation" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Select SL-/ })).toHaveCount(5);
  await page.goto("/?source=SL-101");
  await expect(page.getByText("SL-101", { exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Select SL-/ })).toHaveCount(16);
});

test("a mobile shared link opens the Arabic reader with keyboard return to the list", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/?source=SL-106");
  await expect(page.locator("article .body-text[dir=rtl]")).toBeVisible();
  await page.getByRole("button", { name: "Add to selection" }).click();
  await page.getByRole("button", { name: "Back to sources" }).click();
  await expect(page.getByRole("checkbox", { name: /Select SL-106/ })).toBeChecked();
  await expect(page.getByRole("button", { name: /قياس استهلاك/ })).toBeFocused();
  await page.getByRole("checkbox", { name: /Select SL-101/ }).check();
  await expect(page.getByText("2 selected")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBe(320);
});
