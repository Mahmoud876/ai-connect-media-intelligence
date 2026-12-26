import { test, expect, type Page } from "@playwright/test";

// These tests drive the installed SDK panel through its own OpenRouter transport.
// Playwright answers the provider's address with a fixed script, so nothing leaves
// this machine. It checks our rendering of an answer, never a model's behavior.
type Call = { name: string; args: object };
type Step = { calls: Call[] } | { text: string };
type Sent = { messages: { role: string; content: unknown }[] };

function stream(step: Step) {
  const calls = "calls" in step;
  const delta = calls
    ? { tool_calls: step.calls.map(({ name, args }, index) => ({
      index, id: "call_" + index, type: "function", function: { name, arguments: JSON.stringify(args) },
    })) }
    : { content: step.text };
  return [
    { id: "scripted", model: "scripted/test", choices: [{ index: 0, delta, finish_reason: null }] },
    { id: "scripted", model: "scripted/test",
      choices: [{ index: 0, delta: {}, finish_reason: calls ? "tool_calls" : "stop" }] },
  ].map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join("") + "data: [DONE]\n\n";
}

async function script(page: Page, steps: Step[]) {
  const sent: Sent[] = [];
  await page.route(url => !["127.0.0.1", "localhost"].includes(url.hostname), async route => {
    const request = route.request();
    if (request.url() !== "https://openrouter.ai/api/v1/chat/completions") return route.abort();
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const step = steps[sent.length];
    sent.push(request.postDataJSON());
    if (!step) return route.fulfill({ status: 500, headers, body: "Unexpected request" });
    return route.fulfill({ status: 200, headers: { ...headers, "content-type": "text/event-stream" }, body: stream(step) });
  });
  await page.addInitScript(() => localStorage.setItem("aiconnect:web-account",
    JSON.stringify({ account: "openrouter", key: "not-a-real-key", signInId: "scripted" })));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "OpenRouter" })).toBeVisible();
  return sent;
}

async function capture(page: Page, name: string) {
  if (!process.env.CAPTURE) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `docs/screenshots/${name}.png`, animations: "disabled" });
}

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
