import { expect, type Page } from "@playwright/test";

// These tests drive the installed SDK panel through its own OpenRouter transport.
// Playwright answers the provider's address with a fixed script, so nothing leaves
// this machine. It checks our rendering of an answer, never a model's behavior.
export type Call = { name: string; args: object };
export type Step = { calls: Call[] } | { text: string } | { fail: number } | { hang: true };
type Sent = { messages: { role: string; content: unknown }[] };

function stream(step: { calls: Call[] } | { text: string }) {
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

export async function script(page: Page, steps: Step[], pause = 0) {
  const sent: Sent[] = [];
  await page.route(url => !["127.0.0.1", "localhost"].includes(url.hostname), async route => {
    const request = route.request();
    if (request.url() !== "https://openrouter.ai/api/v1/chat/completions") return route.abort();
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const step = steps[sent.length];
    sent.push(request.postDataJSON());
    if (!step) return route.fulfill({ status: 500, headers, body: "Unexpected request" });
    if ("fail" in step) return route.fulfill({ status: step.fail, headers, contentType: "application/json", body: JSON.stringify({ error: { code: step.fail, message: "Scripted failure" } }) });
    // Never answered, so the page has to stop it.
    if ("hang" in step) return;
    if (pause) await new Promise(resolve => setTimeout(resolve, pause));
    return route.fulfill({ status: 200, headers: { ...headers, "content-type": "text/event-stream" }, body: stream(step) });
  });
  await page.addInitScript(() => localStorage.setItem("aiconnect:web-account",
    JSON.stringify({ account: "openrouter", key: "not-a-real-key", signInId: "scripted" })));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "OpenRouter" })).toBeVisible();
  return sent;
}

export async function capture(page: Page, name: string) {
  if (!process.env.CAPTURE) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `docs/screenshots/${name}.png`, animations: "disabled" });
}
