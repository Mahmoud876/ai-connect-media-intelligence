import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { script, type Step } from "../e2e/scripted";

// Replays answers that Grok gave in the stored evaluation run, word for word. The run file is only read.
// The app, the SDK and the tools are real: every stored tool call runs again against the MCP endpoint.
// Nothing here calls a model, and nothing here is part of the application.
const run = JSON.parse(readFileSync("evals/runs/baseline-grok-4.6.json", "utf8")) as {
  provider: { name: string; model: string };
  results: { case: string; startedAt: string; turns: { question: string; answer: string; status: string; tools: { name: string; args: object }[] }[] }[];
};

export function stored(id: string) {
  const turn = run.results.find(row => row.case === id)?.turns[0];
  if (turn?.status !== "done") throw new Error(`No finished answer is stored for ${id} (${turn?.status}).`);
  const calls = turn.tools.map(({ name, args }) => ({ name, args }));
  return { ...turn, steps: [{ calls }, { text: turn.answer }] as Step[] };
}

const label = `Replay: answers stored from ${run.provider.name} (${run.provider.model}, 26 December 2026), shown through a stand-in account. Tool calls are live.`;

export async function replay(page: Page, ids: string[], pause = 0) {
  // The label is always in view, in a bar of its own below the app.
  await page.addInitScript(text => addEventListener("load", () => setTimeout(() => {
    const style = document.createElement("style");
    style.textContent = `.shell { height: calc(100dvh - 28px); } .aic-panel { bottom: 28px !important; height: auto !important; }
      #replay { position: fixed; inset: auto 0 0; height: 28px; z-index: 200; display: grid; place-items: center; color: white; background: #7c3a00; font: 550 12.5px Arial; }`;
    const note = document.createElement("div");
    note.id = "replay";
    note.textContent = text;
    document.body.append(style, note);
  }, 300)), label);
  return script(page, ids.flatMap(id => stored(id).steps), pause);
}
