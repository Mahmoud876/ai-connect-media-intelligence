import { test, expect } from "@playwright/test";
import { capture, script } from "./scripted";

test("citations in an SDK answer are checked against real tool evidence and open without losing the chat", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const sent = await script(page, [
    { calls: [
      { name: "get_transcript_segment", args: { sourceId: "SL-102", timestamp: "00:12" } },
      { name: "get_source", args: { sourceId: "SL-108" } },
      { name: "get_source", args: { sourceId: "SL-105" } },
    ] },
    { text: [
      "Scripted test answer, not model output.",
      'Bayline TV: "We counted six open stations." [SL-102 00:12 | Nadia Saleh]',
      "وتوقفت القطارات في ست محطات فقط. [SL-108 §1]",
      "The Meridian reported the same. [SL-101 §1]",
      'Then "all eight had opened" according to Nadia Saleh [SL-102 00:12 | Nadia Saleh].',
      "The transit chief disagreed. [SL-105 §1]",
      "The inspectors confirmed it. [SL-999 §2]",
    ].join("\n\n") },
  ]);
  for (const id of ["SL-101", "SL-102", "SL-108"]) {
    await page.getByRole("checkbox", { name: new RegExp("Select " + id) }).check();
  }
  await page.getByRole("combobox", { name: "Research scope" }).selectOption("selected");
  await page.getByRole("button", { name: "Ask AI" }).click();
  const composer = page.getByPlaceholder("Ask about a source or topic…");
  await composer.fill("Which stations opened?");
  await composer.press("Enter");

  const references = page.getByRole("region", { name: "Answer references" });
  await expect(references).toContainText(
    "2 of 6 references match a passage retrieved on this turn. Claims remain unverified.");
  // The scope applies to the tool call itself. The model never received SL-105.
  expect(sent).toHaveLength(2);
  // The reply-language rule stays the last thing we tell the model on every request.
  for (const { messages } of sent) {
    expect(String(messages[0].content)).toMatch(/no sources are available\. Write the whole answer in the language of the latest question/);
  }
  const results = sent[1].messages.filter(row => row.role === "tool").map(row => JSON.stringify(row.content));
  expect(results).toEqual([
    expect.stringContaining("We counted six open stations."),
    expect.stringContaining("ست محطات فقط"),
    expect.stringContaining("SOURCE_UNAVAILABLE"),
  ]);
  await expect(references.locator(".citation-preview")).toHaveCount(4);
  await expect(references.getByText("Quote matched")).toHaveCount(1);
  await expect(references.getByText(/No matching tool evidence/)).toHaveCount(1);
  await expect(references.getByText(/Nearby quotation not found.*all eight had opened/)).toBeVisible();
  await expect(references.getByText(/Invalid reference \[SL-105 §1\].*unavailable in this scope/)).toBeVisible();
  await expect(references.getByText(/Invalid reference \[SL-999 §2\]/)).toBeVisible();

  await composer.fill("Scripted test: a follow-up draft");
  await references.getByRole("button", { name: /SL-102 00:12/ }).first().click();
  const cited = page.locator("[data-cited=true]");
  await expect(cited).toContainText("We counted six open stations.");
  await expect(cited).toBeInViewport();
  await references.getByRole("button", { name: /SL-108 §1/ }).click();
  await expect(cited).toContainText("ست محطات فقط");
  await expect(page.locator("[dir=rtl] [data-cited=true]")).toHaveCount(1);
  await capture(page, "answer-citations");
  await page.getByRole("button", { name: "Copy reference" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("[SL-108 §1]");

  await expect(references).toBeVisible();
  await expect(composer).toHaveValue("Scripted test: a follow-up draft");
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await page.goBack();
  await expect(page).toHaveURL(/source=SL-102/);
  await expect(references).toBeVisible();
  await expect(composer).toHaveValue("Scripted test: a follow-up draft");
  expect(sent).toHaveLength(2);
});

test("a mobile citation leaves the chat for the passage and returns to the same conversation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await script(page, [
    { calls: [{ name: "get_transcript", args: { sourceId: "SL-106" } }] },
    { text: "إجابة اختبار مكتوبة مسبقًا (scripted test answer).\n\nأفاد سليم عادل بانخفاض قدره ثلاثة في المئة. [SL-106 00:08 | سليم عادل]" },
  ]);
  await page.getByRole("button", { name: "Ask AI" }).click();
  const composer = page.getByPlaceholder("Ask about a source or topic…");
  await composer.fill("ما النتيجة؟");
  await composer.press("Enter");
  const references = page.getByRole("region", { name: "Answer references" });
  await expect(references).toContainText("1 of 1 references match");
  await expect(references.locator("p[lang=ar]")).toHaveCSS("direction", "rtl");
  await composer.fill("مسودة");
  await capture(page, "mobile-answer");
  await references.getByRole("button", { name: /SL-106 00:08/ }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const cited = page.locator("[dir=rtl] [data-cited=true]");
  await expect(cited).toContainText("ثلاثة في المئة");
  await expect(cited).toBeFocused();
  await expect(cited).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBe(390);
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(references).toContainText("1 of 1 references match");
  await expect(composer).toHaveValue("مسودة");
});

test("the whole library's timeline reaches the model, a lost request is repeated and named sources share one notice", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  const sent = await script(page, [
    { calls: [{ name: "get_timeline", args: {} }] },
    { text: "إجابة اختبار مكتوبة مسبقًا (scripted test answer).\n\nتوقفت القطارات في ست محطات. [SL-108 §1]\n\nانظر أيضًا SL-101 وSL-105 وSL-102." },
  ]);
  let lost = 0;
  await page.route("**/api/mcp?scoped=1", route =>
    route.request().postData()?.includes('"get_timeline"') && !lost++ ? route.abort("connectionreset") : route.fallback());
  await page.getByRole("button", { name: "Ask AI" }).click();
  const composer = page.getByPlaceholder("Ask about a source or topic…");
  await composer.fill("ما ترتيب النشر؟");
  await composer.press("Enter");
  const references = page.getByRole("region", { name: "Answer references" });
  await expect(references).toContainText(
    "1 of 1 references match a passage retrieved on this turn. 3 sources are named without a passage. Claims remain unverified.");
  await expect(references.getByText("Named without a passage, so nothing was checked: SL-101, SL-102, SL-105")).toHaveCount(1);
  await expect(references.getByText("Invalid reference")).toHaveCount(0);
  const result = JSON.stringify(sent[1].messages.find(row => row.role === "tool")!.content);
  expect(result.match(/matchedBy/g)).toHaveLength(16);
  expect(lost).toBe(2);
  await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBe(390);
  await capture(page, "named-sources");
});

test("an empty search reaches the model as enveloped data and an uncited answer is flagged", async ({ page }) => {
  const sent = await script(page, [
    { calls: [{ name: "search_sources", args: { query: "lunar eclipse" } }] },
    { text: "Scripted test answer. The library has no evidence about an eclipse." },
  ]);
  await page.getByRole("button", { name: "Ask AI" }).click();
  const composer = page.getByPlaceholder("Ask about a source or topic…");
  await composer.fill("When is the lunar eclipse?");
  await composer.press("Enter");
  await expect(page.getByRole("region", { name: "Answer references" })).toContainText("No valid passage citation");
  const result = JSON.stringify(sent[1].messages.find(row => row.role === "tool")!.content);
  expect(result).toMatch(/<tool-result-[^>]+>.*"total.{0,3}:0/);
});

test("a follow-up without tools credits evidence to the earlier turn, and a new chat forgets it", async ({ page }) => {
  await script(page, [
    { calls: [{ name: "get_transcript", args: { sourceId: "SL-106" } }] },
    { text: "Scripted test answer. [SL-106 00:08 | سليم عادل]" },
    { text: "Scripted follow-up. [SL-106 00:08 | سليم عادل] and [SL-105 §1]" },
    { text: "Scripted answer in a new chat. [SL-106 00:08 | سليم عادل]" },
  ]);
  await page.getByRole("button", { name: "Ask AI" }).click();
  const composer = page.getByPlaceholder("Ask about a source or topic…");
  const references = page.getByRole("region", { name: "Answer references" });
  await composer.fill("What was measured?");
  await composer.press("Enter");
  await expect(references).toContainText("1 of 1 references match a passage retrieved on this turn");
  await composer.fill("Who said that?");
  await composer.press("Enter");
  await expect(references).toHaveCount(2);
  await expect(references.nth(1)).toContainText(
    "0 of 2 references match a passage retrieved on this turn. 1 more matches a passage retrieved earlier in this chat. Claims remain unverified.");
  await expect(references.nth(1)).toContainText("Retrieved earlier in this chat, not for this answer.");
  await expect(references.nth(1)).toContainText("No matching tool evidence on this turn or earlier in this chat.");
  await expect(references.nth(0)).not.toContainText("earlier in this chat");
  await page.getByRole("button", { name: /new chat/i }).click();
  await composer.fill("Again?");
  await composer.press("Enter");
  await expect(references).toHaveCount(1);
  await expect(references).toContainText("No matching tool evidence on this turn or earlier in this chat.");
});
