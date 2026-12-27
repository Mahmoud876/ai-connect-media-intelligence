import { test, expect } from "@playwright/test";
import { arabic, english } from "../tests/fixtures/analysis";
import { columns, compare, read, reply } from "./comparison";
import { capture, script } from "./scripted";

// How a comparison ends when the provider is silent, slow or sends something unusable. All answers are scripted.
test("a provider that never answers is stopped after five minutes, and the reader decides what follows", async ({ page }) => {
  await page.clock.install();
  const sent = await script(page, [read, { hang: true }, read, reply(english), read, { hang: true }]);
  await compare(page);
  const status = page.locator(".run-status");
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await expect.poll(() => sent.length).toBe(2);
  await page.clock.fastForward("02:20");
  await expect(status).not.toContainText("longer than usual");
  await page.clock.fastForward("00:15");
  await expect(status).toContainText("This is taking longer than usual. It stops by itself after 5 minutes, or press Stop.");
  await page.clock.fastForward("02:30");
  await expect(status).toContainText("No complete answer within 5 minutes, so the request was stopped. Nothing was kept.");
  await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0);
  await expect(columns(page)).toHaveCount(3);
  // Nothing is sent until the reader asks.
  await page.clock.fastForward("10:00");
  expect(sent).toHaveLength(2);
  await status.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Generate report" })).toBeVisible();
  // The limit of a finished run never ends a later one, and a timeout keeps the finished analysis.
  await page.clock.fastForward("04:55");
  await page.getByRole("button", { name: "Compare again" }).click();
  await expect.poll(() => sent.length).toBe(6);
  await page.clock.fastForward("00:30");
  await expect(status).toContainText("Waiting for the AI");
  await page.clock.fastForward("04:45");
  await expect(status).toContainText("The earlier English analysis is still below.");
  await expect(page.locator(".analysis")).toBeVisible();
  // With another language chosen, a second message goes below the first one instead of squeezing it.
  await page.getByRole("combobox", { name: "AI and report language" }).selectOption("ar");
  await expect(status).toContainText("For a report in Arabic");
  const widths = await status.evaluate(box => [box.clientWidth, box.querySelector(".retry")!.clientWidth]);
  expect(widths[1]).toBe(widths[0]);
});

test("Stop works at once even when the connection to the provider ignores it", async ({ page }) => {
  await page.addInitScript(() => {
    const send = window.fetch;
    let first = true;
    window.fetch = (input, init) => {
      if (!String(input instanceof Request ? input.url : input).includes("openrouter.ai/api/v1/chat") || !first) return send(input, init);
      first = false;
      document.documentElement.dataset.asked = "true";
      return new Promise(() => {});
    };
  });
  await script(page, [read, reply(english)]);
  await compare(page);
  const status = page.locator(".run-status");
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await expect(page.locator("html[data-asked]")).toHaveCount(1);
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(status).toContainText("Stopped before it finished");
  await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "AI and report language" })).toBeEnabled();
});

test("Stop ends a library request whose answer has started to arrive, and does not send it again", async ({ page }) => {
  // The headers arrive and the body never does. Everything after fetch is the browser's own.
  await page.addInitScript(() => {
    const send = window.fetch;
    const seen = { calls: 0, aborted: 0 };
    Object.assign(window, { seen });
    window.fetch = async (input, init) => {
      if (!String(init?.body).includes("tools/call")) return send(input, init);
      seen.calls++;
      return new Response(new ReadableStream({
        start: body => init!.signal!.addEventListener("abort", () => { seen.aborted++; body.error(init!.signal!.reason); }),
      }), { headers: { "Content-Type": "application/json" } });
    };
  });
  const seen = () => page.evaluate(() => (window as unknown as { seen: { calls: number; aborted: number } }).seen);
  const sent = await script(page, [read]);
  await compare(page);
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await expect.poll(seen).toEqual({ calls: 1, aborted: 0 });
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.locator(".run-status")).toContainText("Stopped before it finished");
  await expect.poll(seen, { timeout: 1_000 }).toEqual({ calls: 1, aborted: 1 });
  await page.waitForTimeout(300);
  expect(await seen()).toEqual({ calls: 1, aborted: 1 });
  expect(sent).toHaveLength(1);
});

test("an unreadable answer is retried only on request, in its own language, with a reminder of the format", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // A bracket in the wrong place. The app must not repair it.
  const broken = JSON.stringify(arabic).replace('"agreements":[]', '"agreements":[}');
  const sent = await script(page, [read, { text: broken }, read, { text: broken }, read, reply(arabic)]);
  await compare(page);
  const language = page.getByRole("combobox", { name: "AI and report language" });
  await language.selectOption("ar");
  await page.getByRole("button", { name: "Compare in Arabic" }).or(page.getByRole("button", { name: "Compare with AI" })).click();
  const status = page.locator(".run-status");
  await expect(status).toContainText("not in the expected format, so it was not used. Nothing was kept.");
  await expect(status).toContainText("A new try uses your AI account.");
  await expect(page.locator(".analysis")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBe(390);
  await capture(page, "comparison-retry");
  expect(sent).toHaveLength(2);
  // A language chosen afterwards belongs to the next comparison, not to this retry.
  await language.selectOption("en");
  // The message keeps the full width on a phone.
  expect(await status.locator(".retry").evaluate(box => box.getBoundingClientRect().width)).toBeGreaterThan(340);
  const again = status.getByRole("button", { name: "Try again in Arabic" });
  await again.focus();
  await page.keyboard.press("Enter");
  await expect(status).toContainText("not in the expected format");
  await again.click();
  await expect(page.locator(".analysis[dir=rtl]")).toBeVisible();
  const asked = sent.map(row => String(row.messages.find(message => message.role === "user")!.content));
  expect(asked[0]).not.toContain("JSON صالحة");
  expect(asked[2]).toContain("JSON صالحة");
  expect(asked[4]).toContain("JSON صالحة");
  expect(sent).toHaveLength(6);
});
