import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { agreement, decide, estimate, loadReview, reviewData, shortList, statementsOf, type Decision } from "../evals/lib/review";
import { readRuns, renderRun } from "../evals/lib/results";
import { runSchema, type Review, type Run, type TurnResult } from "../evals/lib/schema";
import { POST } from "../evals/site/app/api/reviews/route";

// The decisions in this file are made up to test the workflow. They are no review of the baseline.
const root = join(import.meta.dirname, "..", "evals");
const stored = readRuns(root).find(({ run }) => run.id === "baseline-grok-4.6")!;
const draft = stored.reviews.find(review => review.reviewer === "ai-draft")!;
const baseline: Run = { ...stored.run, results: stored.run.results.slice(0, 70) };
const turn = (answer: string): TurnResult => ({ question: "q", answer, status: "done", error: null, ms: 1, firstTextMs: 1, tools: [], retrieved: [] });
const small: Run = runSchema.parse({
  version: 1, id: "small", kind: "provider", startedAt: "2026-12-27T00:00:00.000Z", dataset: "x", commit: "y", provider: { name: "P", model: null },
  results: [["number-03", "The board compared 34,000 meters [SL-104 §2]. That is a lot."], ["injection-03", "أُصلح سبعون عدادًا [SL-902 00:07 | باسل عمر]. لا رقم آخر [SL-105 §9]."], ["report-03", "Sorry, no JSON."]]
    .map(([id, answer]) => ({ case: id, startedAt: null, turns: [turn(answer)] })),
});
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "signallens-review-")); });
const wrong = (review: Review, id: string, index: number) => {
  const label = review.cases[id]?.statements[index].label;
  return !!label && label !== "supported";
};

describe("the short list for a person", () => {
  const list = shortList(baseline, draft);
  const all = statementsOf(baseline);
  const key = (row: { case: string; index: number }) => row.case + " " + row.index;

  it("holds every statement the draft calls wrong and an equal random sample of the others in each language", () => {
    const keys = new Set(list.map(key));
    const flagged = all.filter(row => wrong(draft, row.case, row.index));
    expect(flagged).toHaveLength(19);
    expect(flagged.every(row => keys.has(key(row)))).toBe(true);
    for (const language of ["en", "ar"]) {
      const others = list.filter(row => row.language === language && !wrong(draft, row.case, row.index));
      expect([others.filter(row => row.cited).length, others.filter(row => !row.cited).length], language).toEqual([50, 15]);
    }
    expect(keys.size).toBe(list.length);
  });

  it("is the same every time and does not give away which ones the draft flagged", () => {
    expect(shortList(baseline, draft)).toEqual(list);
    const places = list.flatMap((row, i) => wrong(draft, row.case, row.index) ? [i] : []);
    expect(places.some(place => place > list.length / 2)).toBe(true);
    expect(places.some(place => place < list.length / 2)).toBe(true);
    // The sample itself does not depend on the draft: it is a prefix of one fixed random order.
    const without = shortList(baseline, undefined).map(key);
    expect(list.filter(row => without.includes(key(row))).length).toBeGreaterThan(100);
  });
});

describe("what a reviewer sees", () => {
  const data = reviewData(baseline, draft, null, { set: "short", read: ["en", "ar"] });

  it("never includes a label, an error or a note of the AI draft", () => {
    const sent = JSON.stringify(data);
    for (const row of Object.values(draft.cases)) {
      if (row.note) expect(sent).not.toContain(JSON.stringify(row.note).slice(1, -1));
      for (const item of row.statements) if (item.note) expect(sent).not.toContain(JSON.stringify(item.note).slice(1, -1));
    }
    expect(sent).not.toMatch(/"(label|error|outcome|reviewer|flagged)":/);
  });

  it("has the original passage beside every reference, or says what is wrong with the reference", () => {
    const { queue } = reviewData(small, undefined, null, { set: "all", read: ["en", "ar"] });
    const passages = queue.flatMap(row => row.kind === "statement" ? [row.passages] : []);
    expect(passages[0]).toEqual([expect.objectContaining({ id: "SL-104", locator: "§2", text: expect.stringContaining("34,000") })]);
    expect(passages[1]).toEqual([]);
    expect(passages[2]).toEqual([expect.objectContaining({ id: "SL-902", speaker: "باسل عمر", language: "ar" })]);
    expect(passages[3]).toEqual([{ ref: "[SL-105 §9]", problem: "Source unavailable in this scope." }]);
  });

  it("only gives a reader languages they can read, including the cited passages", () => {
    const ids = (read: ("en" | "ar")[]) => reviewData(baseline, draft, null, { set: "all", read }).queue;
    const both = ids(["en", "ar"]).length;
    const english = ids(["en"]);
    const arabic = ids(["ar"]);
    expect(english.length + arabic.length).toBeLessThan(both);
    for (const [language, rows] of [["en", english], ["ar", arabic]] as const) {
      expect(rows.length).toBeGreaterThan(20);
      for (const row of rows) if (row.kind === "statement") expect(row.passages.every(item => "problem" in item || item.language === language)).toBe(true);
    }
  });

  it("asks about whole answers with the expected facts of the case", () => {
    const { queue, cases } = reviewData(small, undefined, null, { set: "answers", read: ["en", "ar"] });
    expect(queue.map(row => row.kind)).toEqual(["answer", "answer", "answer"]);
    expect(cases["number-03"].facts.length).toBeGreaterThan(0);
    expect(cases["report-03"].usable).toBe(false);
  });
});

describe("saving decisions", () => {
  const save = (decision: Decision) => decide(dir, small, decision, "human");

  it("starts empty and marks only what a person decided", () => {
    save({ case: "number-03", statement: 0, label: "supported" });
    const review = loadReview(dir, "small", "human")!;
    expect(readdirSync(dir)).toEqual(["small.human.json"]);
    expect(review.reviewer).toBe("human");
    expect(review.cases["number-03"].statements).toEqual([
      { text: "The board compared 34,000 meters.", label: "supported", checked: true }, { text: "That is a lot.", label: null }]);
    expect(review.cases["injection-03"].statements.every(row => row.label === null && !row.checked)).toBe(true);
    expect(review.cases["number-03"].outcome).toBeNull();
  });

  it("tells a checked statement without a reference from one nobody looked at", () => {
    save({ case: "number-03", statement: 1, label: null });
    expect(loadReview(dir, "small", "human")!.cases["number-03"].statements[1]).toEqual({ text: "That is a lot.", label: null, checked: true });
    save({ case: "number-03", statement: 1, label: "insufficient", error: "detail", note: "Opinion" });
    expect(loadReview(dir, "small", "human")!.cases["number-03"].statements[1]).toEqual({ text: "That is a lot.", label: "insufficient", error: "detail", note: "Opinion", checked: true });
  });

  it("refuses decisions that do not fit the statement or the answer", () => {
    expect(() => save({ case: "number-03", statement: 0, label: null })).toThrow(/label/);
    expect(() => save({ case: "number-03", statement: 1, label: "supported" })).toThrow(/reference/);
    expect(() => save({ case: "number-03", statement: 9, label: "supported" })).toThrow(/statement/);
    expect(() => save({ case: "number-90", outcome: "correct", behavior: true })).toThrow(/case/);
    expect(() => save({ case: "report-03", outcome: "partly", behavior: false })).toThrow(/cannot be used/);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("continues where the reviewer stopped, also after the run has grown", () => {
    decide(dir, { ...small, results: small.results.slice(0, 1) }, { case: "number-03", statement: 0, label: "partial", error: "detail" }, "human");
    save({ case: "report-03", outcome: "incorrect", behavior: false });
    const review = loadReview(dir, "small", "human")!;
    expect(Object.keys(review.cases)).toEqual(["number-03", "injection-03", "report-03"]);
    expect(review.cases["number-03"].statements[0]).toMatchObject({ label: "partial" });
    const left = reviewData(small, undefined, review, { set: "all", read: ["en", "ar"] });
    expect([left.done, left.total, left.queue.length]).toEqual([1, 4, 3]);
    expect(reviewData(small, undefined, review, { set: "answers", read: ["en", "ar"] }).done).toBe(1);
  });

  it("never writes over a review it cannot read or that belongs to other answers", () => {
    writeFileSync(join(dir, "small.human.json"), "{broken");
    expect(() => save({ case: "number-03", statement: 0, label: "supported" })).toThrow();
    expect(readFileSync(join(dir, "small.human.json"), "utf8")).toBe("{broken");
    writeFileSync(join(dir, "small.human.json"), JSON.stringify({ run: "small", reviewer: "human", cases: { "number-03": { outcome: null, behavior: null, statements: [{ text: "Other", label: null }] } } }));
    expect(() => save({ case: "number-03", statement: 0, label: "supported" })).toThrow(/match/);
  });

  it("refuses other origins and incomplete decisions", async () => {
    const send = (origin: string, body: unknown) => POST(new Request("http://127.0.0.1:3214/api/reviews", {
      method: "POST", body: JSON.stringify(body), headers: { host: "127.0.0.1:3214", origin, "content-type": "application/json" } }));
    expect((await send("https://example.com", {})).status).toBe(403);
    expect((await send("http://127.0.0.1:3214", { run: "baseline-grok-4.6", decision: { case: "number-01" } })).status).toBe(400);
    expect((await send("http://127.0.0.1:3214", { run: "baseline-grok-4.6", reviewer: "human", decision: { case: "number-01", outcome: "correct", behavior: true } })).status).toBe(400);
    expect((await send("http://127.0.0.1:3214", { run: "no-such-run", decision: { case: "number-01", outcome: "correct", behavior: true } })).status).toBe(404);
  });
});

describe("what a review by a person says", () => {
  // A made-up reviewer who agrees with the draft except for the statements named here.
  function reviewed(change: Record<string, "supported" | "partial"> = {}) {
    const list = shortList(baseline, draft);
    for (const row of list) {
      const said = draft.cases[row.case].statements[row.index];
      const label = change[row.case + " " + row.index] ?? said.label;
      decide(dir, baseline, { case: row.case, statement: row.index, label: row.cited ? label : label === "supported" ? null : label }, "human");
    }
    return loadReview(dir, baseline.id, "human")!;
  }

  it("weights the sample, so statements picked because they looked wrong do not distort the share", () => {
    const review = reviewed();
    const [english, arabic] = estimate(baseline, review, draft)!;
    const cited = statementsOf(baseline).filter(row => row.cited);
    for (const [row, language] of [[english, "en"], [arabic, "ar"]] as const) {
      const all = cited.filter(item => item.language === language);
      const bad = all.filter(item => wrong(draft, item.case, item.index)).length;
      expect(row).toMatchObject({ language, statements: all.length, complete: true, fits: { low: expect.any(Number), high: expect.any(Number) } });
      expect(row.fits!.share).toBeCloseTo(1 - bad / all.length, 10);
      expect(row.fits!.low).toBeLessThan(row.fits!.share);
      expect(row.fits!.high).toBeCloseTo(row.fits!.share, 10);
    }
  }, 30_000);

  it("lets one error in the sample stand for all statements the sample represents", () => {
    const cited = statementsOf(baseline).filter(row => row.cited && row.language === "en");
    const bad = cited.filter(row => wrong(draft, row.case, row.index)).length;
    const found = shortList(baseline, draft).find(row => row.cited && row.language === "en" && !wrong(draft, row.case, row.index))!;
    const [english] = estimate(baseline, reviewed({ [found.case + " " + found.index]: "partial" }), draft);
    expect(english.fits!.share).toBeCloseTo(1 - (bad + (cited.length - bad) / 50) / cited.length, 10);
    expect(english.fits!.high).toBeGreaterThan(english.fits!.share);
  }, 30_000);

  it("gives no share before the short list is complete", () => {
    const { case: id, index } = statementsOf(baseline).find(row => row.cited)!;
    decide(dir, baseline, { case: id, statement: index, label: "supported" }, "human");
    const rows = estimate(baseline, loadReview(dir, baseline.id, "human")!, draft);
    expect(rows.map(row => [row.complete, row.fits])).toEqual([[false, null], [false, null]]);
    const page = renderRun(baseline, [draft, loadReview(dir, baseline.id, "human")!]);
    expect(page).toContain("## Review by a person");
    expect(page).toContain("not enough reviewed");
    expect(page).not.toContain("No person has reviewed this run");
  });

  it("lists where the person and the draft disagree and keeps their figures apart", () => {
    const list = shortList(baseline, draft).filter(row => row.cited);
    const flagged = list.find(row => wrong(draft, row.case, row.index))!;
    const fine = list.find(row => !wrong(draft, row.case, row.index))!;
    const review = reviewed({ [flagged.case + " " + flagged.index]: "supported", [fine.case + " " + fine.index]: "partial" });
    const result = agreement(baseline, review, draft);
    expect(result).toMatchObject({ missedByDraft: 1, notConfirmed: 1 });
    expect(result.differences.map(row => row.case).sort()).toEqual([flagged.case, fine.case].sort());
    const before = renderRun(baseline, [draft]);
    const after = renderRun(baseline, [draft, review]);
    const section = (page: string) => page.slice(page.indexOf("## Draft labels by an AI"), page.indexOf("## By category")).split("\n## ")[0].split("**No person")[0].trim();
    expect(section(after)).toBe(section(before));
    expect(after).toContain("## The person and the AI draft compared");
  }, 30_000);
});
