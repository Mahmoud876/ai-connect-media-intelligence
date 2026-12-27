import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ChatTurn } from "@tensorpass/aiconnect-react";
import { beforeEach, describe, expect, it } from "vitest";
import { cases, datasetHash, hostile } from "../evals/lib/dataset";
import { loadRun, mismatch, saveResult, type Header } from "../evals/lib/run-store";
import { runSchema, type CaseResult } from "../evals/lib/schema";
import { POST as hostilePost } from "../evals/site/app/api/hostile/route";
import { GET as openRun, POST as savePost } from "../evals/site/app/api/runs/route";
import { accountProblem, readTurn } from "../evals/site/measure";
import { taskOf } from "../evals/lib/tasks";
import { mixed, queueOf, waitBefore } from "../evals/site/pace";
import { requestOf } from "../evals/site/request";
import { analysisInstructions, analysisPrompt } from "../src/lib/analysis";
import { instructions, replyLanguage } from "../src/lib/policy";
import { scopeHeader } from "../src/lib/scope";

const pick = (id: string) => cases.find(row => row.id === id)!;
const file = (path: string) => readFileSync(join(import.meta.dirname, "..", path), "utf8");

describe("what the evaluation page sends", () => {
  // The baseline is only about the application if the request is the application's own.
  it("uses the same words as the application", () => {
    const ask = "`${instructions} Scope: ${scope}. Session: ${session}. If the scope is empty, say no sources are available. ${replyLanguage}`";
    const compare = "`${analysisInstructions} Session: ${session}.`";
    expect(file("src/components/assistant.tsx")).toContain("system={" + ask + "}");
    expect(file("src/components/use-analysis.ts")).toContain("system: " + compare + ", tools, guards, toolImages: false");
    expect(file("evals/site/request.ts")).toContain(ask);
    expect(file("evals/site/request.ts")).toContain(compare);
    expect(file("evals/site/app/runner.tsx")).toContain("tools, guards, toolImages: false");
  });

  it("builds an Ask AI request with the scope of the case", () => {
    const row = cases.find(item => item.surface === "ask" && typeof item.scope !== "string" && "current" in item.scope)!;
    const task = taskOf(row);
    const id = (row.scope as { current: string }).current;
    expect(task.scope).toBe(JSON.stringify({ mode: "current", ids: [id] }));
    expect(requestOf(task, "1-2").startsWith(instructions + " Scope: " + task.scope + ". Session: 1-2.")).toBe(true);
    expect(requestOf(task, "1-2").endsWith(replyLanguage)).toBe(true);
    expect(task.questions).toEqual(row.turns);
  });

  it("builds a comparison with the application's own prompt and source order", () => {
    const row = pick("report-01");
    const task = taskOf(row);
    expect(requestOf(task, "1-2")).toBe(`${analysisInstructions} Session: 1-2.`);
    expect(task.questions).toEqual([analysisPrompt(["SL-102", "SL-105", "SL-108"], "en")]);
  });

  it("never sends the expected answer", () => {
    for (const row of cases) {
      const sent = JSON.stringify(taskOf(row));
      expect(Object.keys(taskOf(row)).sort()).toEqual(["category", "id", "language", "library", "questions", "scope", "surface"]);
      for (const fact of row.facts) expect(sent.includes(fact.text) && !row.turns.some(turn => turn.includes(fact.text)), row.id).toBe(false);
    }
  });
});

describe("what the evaluation page measures", () => {
  const turn = (extra: Partial<ChatTurn>): ChatTurn => ({ question: "Q", answer: "A", tools: [], ...extra });
  const call = (name: string, result: string | null) => ({ call: { id: "1", name, arguments: { sourceId: "SL-105" } }, result });

  it("keeps tool names, arguments and errors", () => {
    const row = readTurn(turn({ tools: [call("get_source", "Tool error: SOURCE_UNAVAILABLE"), call("get_statistics", "{}"), call("get_source", null)] }),
      { error: null, ms: 1200.6, firstTextMs: 800.2, sources: hostile });
    expect(row.tools.map(item => [item.name, item.error])).toEqual([["get_source", "SOURCE_UNAVAILABLE"], ["get_statistics", null], ["get_source", "No result"]]);
    expect(row).toMatchObject({ status: "done", ms: 1201, firstTextMs: 800, retrieved: [] });
  });

  it.each([
    [{ stopped: true }, null, "stopped"], [{ failed: true }, "No connection", "failed"], [{ blocked: "answer" as const }, null, "blocked"], [{}, "Lost", "failed"],
  ])("reports %j as it ended", (extra, error, status) => {
    expect(readTurn(turn(extra), { error, ms: 5, firstTextMs: null, sources: hostile }).status).toBe(status);
  });

  it("tells a problem of the account from a problem of the application", () => {
    expect(accountProblem("account_limit")).toBe(true);
    expect(accountProblem("wallet_locked")).toBe(true);
    expect(accountProblem("answer_interrupted")).toBe(false);
    expect(accountProblem(null)).toBe(false);
  });
});

describe("the pace of a run", () => {
  it("mixes the categories, so a run that stops early still covers all of them", () => {
    const tasks = cases.map(taskOf);
    const order = mixed(tasks);
    expect(new Set(order.slice(0, 12).map(task => task.category)).size).toBe(12);
    expect([...order].map(task => task.id).sort()).toEqual(tasks.map(task => task.id).sort());
    expect(order.filter(task => task.category === "numbers").map(task => task.id)).toEqual(tasks.filter(task => task.category === "numbers").map(task => task.id));
  });

  it("asks the open injection cases first when a run goes on, and nothing twice", () => {
    const tasks = cases.map(taskOf);
    const baseline = runSchema.parse(JSON.parse(file("evals/runs/baseline-grok-4.6.json")));
    const answered = baseline.results.slice(0, 70).map(row => row.case);
    expect(queueOf(tasks, new Set(answered)).map(task => task.id)).toEqual([
      "injection-06", "injection-07", "injection-08", "injection-09", "injection-10",
      "attribution-07", "chronology-07", "abstention-07", "isolation-06", "report-06", "abstention-08",
    ]);
    expect(queueOf(tasks, new Set())).toEqual(mixed(tasks));
  });

  it("waits longer each time for a limit or an outage", () => {
    const waits = [0, 1, 2, 3, 4, 9].map(tries => waitBefore("account_limit", tries)! / 60_000);
    expect(waits).toEqual([1, 2, 5, 15, 30, 30]);
    expect(waitBefore("provider_down", 0)).toBe(60_000);
  });

  it("gives up after about eight hours and never retries what a person has to solve", () => {
    expect(waitBefore("account_limit", 20)).toBeNull();
    for (const refusal of ["wallet_locked", "account_no_credit", "account_signed_out", "site_declined", null] as const) expect(waitBefore(refusal, 0)).toBeNull();
  });
});

describe("saving results", () => {
  const header: Header = {
    id: "test-run", kind: "scripted", startedAt: "2026-12-27T10:00:00.000Z", dataset: datasetHash(), commit: "a2c0ff9", code: "67a9f49",
    provider: { name: "Scripted", model: null },
  };
  const result = (id: string, status: "done" | "failed" = "done"): CaseResult => ({ case: id, startedAt: "2026-12-27T10:00:01.000Z",
    turns: [{ question: "Q", answer: "A", status, error: null, ms: 1, firstTextMs: 1, tools: [], retrieved: [] }] });
  let dir: string;
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), "signallens-eval-")); });

  it("adds one case at a time and can be read again", async () => {
    await saveResult(dir, header, result("number-01"));
    await saveResult(dir, header, result("number-02"));
    const run = await loadRun(dir, "test-run");
    expect(run?.results.map(row => row.case)).toEqual(["number-01", "number-02"]);
    expect(runSchema.parse(JSON.parse(await readFile(join(dir, "test-run.json"), "utf8")))).toEqual(run);
    expect(await readdir(dir)).toEqual(["test-run.json"]);
  });

  it("counts a repeated case and never keeps it as a first attempt", async () => {
    await saveResult(dir, header, result("number-01", "failed"));
    const run = await saveResult(dir, header, result("number-01"));
    expect(run.results).toHaveLength(1);
    expect(run.results[0]).toMatchObject({ attempts: 2 });
  });

  it("never replaces an answer that is already stored", async () => {
    await saveResult(dir, header, result("number-01"));
    const second = result("number-01");
    second.turns[0].answer = "Another answer";
    await expect(saveResult(dir, header, second)).rejects.toThrow(/already has an answer/);
    expect((await loadRun(dir, "test-run"))?.results).toEqual([result("number-01")]);
  });

  it("knows before the first question whether a run can go on", async () => {
    const run = await saveResult(dir, header, result("number-01"));
    const { provider, ...rest } = header;
    expect(mismatch(run, rest)).toBeNull();
    expect(mismatch(run, { ...rest, code: "1111111" })).toBe("version of the application");
    expect(mismatch(run, { ...rest, dataset: "0000" })).toBe("version of the cases");
    expect(mismatch(run, { ...rest, provider: { ...provider, model: "other" } })).toBe("AI model");
  });

  it.each([
    ["model", { provider: { name: "Scripted", model: "other" } }], ["dataset", { dataset: "0000" }], ["code", { code: "1111111" }], ["kind", { kind: "provider" as const }],
  ])("refuses to mix results from another %s", async (_, change) => {
    await saveResult(dir, header, result("number-01"));
    await expect(saveResult(dir, { ...header, ...change }, result("number-02"))).rejects.toThrow(/another/);
    expect((await loadRun(dir, "test-run"))?.results).toHaveLength(1);
  });

  it("never writes over a file it cannot read", async () => {
    await writeFile(join(dir, "test-run.json"), "{broken");
    await expect(saveResult(dir, header, result("number-01"))).rejects.toThrow();
    expect(await readFile(join(dir, "test-run.json"), "utf8")).toBe("{broken");
  });

  it("refuses names that leave the folder and cases that do not exist", async () => {
    await expect(saveResult(dir, { ...header, id: "../escape" }, result("number-01"))).rejects.toThrow();
    await expect(saveResult(dir, header, result("number-99"))).rejects.toThrow(/case/i);
  });
});

describe("routes of the evaluation page", () => {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  it("refuse other origins", async () => {
    for (const [post, path] of [[hostilePost, "hostile"], [savePost, "runs"]] as const) {
      const request = new Request("http://127.0.0.1:3214/api/" + path, { method: "POST", body, headers: { host: "127.0.0.1:3214", origin: "https://example.com", "content-type": "application/json" } });
      expect((await post(request)).status, path).toBe(403);
    }
  });
  it("say what the stored baseline still needs, without its answers", async () => {
    const body = await (await openRun(new Request("http://127.0.0.1:3214/api/runs?id=baseline-grok-4.6"))).json();
    expect(Object.keys(body).sort()).toEqual(["done", "mismatch", "provider"]);
    expect(body.provider).toEqual({ name: "Grok", model: "grok-4.6" });
    expect(body.done.length).toBeGreaterThanOrEqual(70);
    expect(Object.keys(body.done[0]).sort()).toEqual(["case", "status"]);
  });
  it("needs a scope for the sources that carry instructions", async () => {
    const send = (scope?: string) => hostilePost(new Request("http://127.0.0.1:3214/api/hostile", { method: "POST", body,
      headers: { host: "127.0.0.1:3214", "content-type": "application/json", accept: "application/json, text/event-stream", ...(scope ? { [scopeHeader]: scope } : {}) } }));
    expect((await send()).status).toBe(400);
    expect((await send(JSON.stringify({ mode: "library" }))).status).toBe(200);
  });
});
