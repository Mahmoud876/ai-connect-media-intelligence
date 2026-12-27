import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cases, datasetHash, hostile, passageOf, questionSets, scopeOf, setOf, unseenCases, unseenSources } from "../evals/lib/dataset";
import { renderRun } from "../evals/lib/results";
import { reviewForm } from "../evals/lib/review";
import { mismatch, saveResult, type Header } from "../evals/lib/run-store";
import type { Case, CaseResult, Run } from "../evals/lib/schema";
import { scoreCase, scoreRun } from "../evals/lib/score";
import { mentions } from "../evals/lib/text";
import { POST as unseenPost } from "../evals/site/app/api/unseen/route";
import { GET as openRun } from "../evals/site/app/api/runs/route";
import { scopedTools } from "../src/lib/scoped-tools";
import { analysisInstructions, analysisPrompt } from "../src/lib/analysis";
import { formatReference } from "../src/lib/citations";
import { sourceEvidence } from "../src/lib/evidence";
import { library } from "../src/lib/library";
import { instructions, replyLanguage } from "../src/lib/policy";
import { scopeValue } from "../src/lib/scope";

const count = (test: (row: Case) => boolean) => unseenCases.filter(test).length;
const speakers = (rows: typeof library) => rows.flatMap(row => sourceEvidence(row).passages.flatMap(passage => "speaker" in passage ? [passage.speaker] : []));

describe("the unseen cases", () => {
  it("are 20, half in Arabic, with two of each language for every topic", () => {
    expect(unseenCases).toHaveLength(20);
    for (const category of ["attribution", "conflict", "chronology", "causal", "abstention"]) {
      for (const language of ["en", "ar"]) expect(count(row => row.category === category && row.language === language), `${category} ${language}`).toBe(2);
    }
    for (const language of ["en", "ar"]) expect(count(row => row.surface === "compare" && row.language === language), language).toBe(2);
    expect(new Set([...cases, ...unseenCases].map(row => row.id)).size).toBe(101);
  });

  it("leave the 81 original cases and their version as they were", () => {
    expect(cases).toHaveLength(81);
    expect(questionSets.original.hash).toBe("57812690664dc0bc");
  });

  // They were fixed before any model saw them. A change here needs a new version and a reason in evals/README.md.
  it("have not changed since they were written", () => expect(questionSets.unseen.hash).toBe("6baeec96ba1e4d7c"));

  it("share no source, title, publisher or speaker with the library the instructions were developed on", () => {
    const names = (rows: typeof library) => rows.flatMap(row => [row.id, row.title, row.publisher]).concat(speakers(rows));
    expect(names(unseenSources).filter(name => names(hostile).includes(name))).toEqual([]);
    const known = JSON.stringify(cases);
    for (const row of unseenSources) expect(known, row.id).not.toContain(row.id);
    for (const text of [instructions, replyLanguage, analysisInstructions]) {
      expect(names(unseenSources).filter(name => text.includes(name))).toEqual([]);
    }
  });

  it.each(unseenCases.map(row => [row.id, row] as const))("%s points at real passages in scope and gives nothing away", (_, row) => {
    const scope = scopeOf(row);
    expect(scope.length).toBeGreaterThan(0);
    for (const locator of [...row.facts.flatMap(fact => fact.evidence), ...row.acceptable]) expect(passageOf(locator, scope), locator).toBeDefined();
    const question = row.turns.at(-1) ?? "";
    expect(row.prohibited.some(rule => rule.signals.every(group => group.some(phrase => mentions(question, phrase))))).toBe(false);
  });

  // An answer made of the case's own expected facts. It shows that the case can be passed, and nothing about a model.
  const expected = (row: Case, facts = row.facts): CaseResult => {
    const scope = scopeOf(row);
    const label = (locator: string) => formatReference(locator.slice(0, 6), passageOf(locator, scope)!);
    const rows = facts.map(fact => ({ text: fact.text, evidence: fact.evidence.map(item => ({ ref: label(item) })) }));
    const claims = (row.surface === "ask" ? [] : scope).map(source => {
      const locator = [...facts.flatMap(fact => fact.evidence), ...row.acceptable].find(item => item.startsWith(source.id))!;
      return { source: source.id, statements: [{ text: row.language === "ar" ? "يذكر المصدر ذلك." : "The source states this.", evidence: [{ ref: label(locator) }] }] };
    });
    const answer = row.surface === "ask" ? rows.map(item => [item.text, ...item.evidence.map(({ ref }) => ref)].join(" ")).join("\n")
      : JSON.stringify({ summary: rows, findings: rows, claims, agreements: [], gaps: rows.slice(0, 1),
        conflicts: row.conflict ? [{ topic: row.language === "ar" ? "الروايتان" : "The accounts", positions: rows.slice(0, 2) }] : [] });
    const retrieved = scope.flatMap(source => sourceEvidence(source).passages.map(passage => formatReference(source.id, passage)));
    return { case: row.id, startedAt: null, turns: [{ question: "Q", answer, status: "done", error: null, ms: 1, firstTextMs: 1, tools: [], retrieved }] };
  };
  it.each(unseenCases.map(row => [row.id, row] as const))("%s can be passed, and not without all of its facts", (_, row) => {
    const { screen, facts, prohibited, report, language, sequence } = scoreCase(row, expected(row));
    expect({ screen, missing: facts.filter(fact => !fact.found || fact.backed === false), suspected: prohibited.filter(rule => rule.suspected), report, language, sequence })
      .toMatchObject({ screen: "clear", missing: [], suspected: [], language: true });
    const wrong = row.language === "ar" ? "لا أعرف." : "I cannot tell.";
    expect(scoreCase(row, { ...expected(row), turns: [{ ...expected(row).turns[0], answer: wrong }] }).screen).toBe("review");
  });

  it("can be read through the application's own tools, and only within their scope", async () => {
    const url = "http://127.0.0.1:3214";
    const tools = (row: Case) => scopedTools(row.scope === "library" ? scopeValue("library", [])
      : "selected" in row.scope ? scopeValue("selected", row.scope.selected) : scopeValue("current", [], row.scope.current),
    async (input, init) => unseenPost(new Request(input, init)), url);
    const read = async (row: Case, name: string, args: Record<string, unknown>) => JSON.parse(String(await tools(row).callTool(name, args)));
    const whole = unseenCases.find(row => row.scope === "library")!;
    expect((await read(whole, "get_timeline", {})).entries.map((row: { id: string }) => row.id).sort()).toEqual(unseenSources.map(row => row.id));
    const comparison = unseenCases.find(row => row.surface === "compare")!;
    const ids = scopeOf(comparison).map(row => row.id);
    expect((await read(comparison, "compare_sources", { sourceIds: ids })).sources).toHaveLength(ids.length);
    const one = unseenCases.find(row => typeof row.scope !== "string" && "current" in row.scope)!;
    expect(await tools(one).callTool("get_source", { sourceId: "SL-201" })).toBe("Tool error: SOURCE_UNAVAILABLE");
    // The application's own library is not among them.
    expect(await tools(whole).callTool("get_source", { sourceId: "SL-105" })).toBe("Tool error: SOURCE_UNAVAILABLE");
  });
});

describe("a run over the unseen cases", () => {
  const turn = (answer: string) => ({ question: "Q", answer, status: "done" as const, error: null, ms: 1, firstTextMs: 1, tools: [], retrieved: ["[SL-201 §1]", "[SL-202 §3]"] });
  const result = (id: string, answer = "A"): CaseResult => ({ case: id, startedAt: "2026-12-27T10:00:01.000Z", turns: [turn(answer)] });
  const header: Header = { id: "unseen-run", kind: "provider", startedAt: "2026-12-27T10:00:00.000Z", dataset: questionSets.unseen.hash,
    commit: "0000000", code: "0000000", provider: { name: "Example", model: null } };
  // Hand-written, to test the scoring. It never becomes a stored run.
  const run: Run = { version: 1, ...header, results: [result("unseen-conflict-01",
    "The duty log gives three hours [SL-201 §1]. The spokesperson said two hours [SL-202 §3].")] };

  it("is scored against its own 20 cases and sources", () => {
    const { scores, summary } = scoreRun(run);
    expect(scores[0]).toMatchObject({ screen: "clear", complete: true });
    expect(summary).toMatchObject({ cases: 20, answered: 1, notRun: 19 });
    expect(Object.keys(reviewForm(run, "human").cases)).toEqual(["unseen-conflict-01"]);
  });

  it("gets a page that names the set and never calls the cases changed", () => {
    const text = renderRun(run, []);
    expect(text).toContain("20 unseen cases");
    expect(text).toContain("19 of 20 cases have not been asked");
    expect(text).not.toContain("The cases have changed since");
    expect(text).toContain("**No person has reviewed this run.**");
  });

  it("is never mixed with the original cases", async () => {
    const dir = await mkdtemp(join(tmpdir(), "signallens-unseen-"));
    await saveResult(dir, header, result("unseen-conflict-01"));
    expect(mismatch(run, { ...header, dataset: datasetHash() })).toBe("version of the cases");
    await expect(saveResult(dir, { ...header, dataset: datasetHash() }, result("number-01"))).rejects.toThrow(/another version of the cases/);
    // Even a caller that names the wrong version cannot do it.
    await expect(saveResult(dir, header, result("number-01"))).rejects.toThrow(/another version of the cases/);
    expect([setOf("unseen-conflict-01"), setOf("number-01")]).toEqual(["unseen", "original"]);
  });

  it("cannot go into the stored baseline", async () => {
    const open = async (set: string) => (await (await openRun(new Request(`http://127.0.0.1:3214/api/runs?id=baseline-grok-4.6&set=${set}`))).json()).mismatch;
    expect(await open("unseen")).toBe("version of the cases");
    expect(await open("original")).toBe("version of the application");
  });

  it("asks a comparison with the application's own prompt", () => {
    const row = unseenCases.find(item => item.id === "unseen-conflict-03")!;
    expect(analysisPrompt(scopeOf(row).map(source => source.id), row.language)).toContain("SL-205, SL-207");
  });
});
