import { describe, expect, it } from "vitest";
import { cases } from "../evals/lib/dataset";
import { claimsOf, scoreCase, scoreRun, wilson } from "../evals/lib/score";
import { resultSchema, runSchema, type Run, type TurnResult } from "../evals/lib/schema";

// Every answer here is written by hand to test the scorer. None of it is model output.
const find = (id: string) => cases.find(row => row.id === id)!;
const turn = (answer: string, more: Partial<TurnResult> = {}): TurnResult => ({
  question: "q", answer, status: "done", error: null, ms: 1000, firstTextMs: 400, tools: [], retrieved: [], ...more,
});
const score = (id: string, ...turns: TurnResult[]) => scoreCase(find(id), { case: id, startedAt: null, turns });

const good = "The board compared 34,000 household meters [SL-104 §2]. May readings were unavailable for 4,600 of them [SL-104 §2 | \"4,600 meters\"].";
const read = { retrieved: ["[SL-104 §1]", "[SL-104 §2]", "[SL-104 §3]"] };

describe("scoring one case", () => {
  it("accepts an answer that states every fact and cites retrieved, acceptable evidence", () => {
    const row = score("number-03", turn(good, read));
    expect(row.facts.map(fact => [fact.found, fact.backed])).toEqual([[true, true], [true, true]]);
    // One entry per passage, as in the application.
    expect(row.citations).toMatchObject({ total: 1, valid: 1, retrieved: 1, onTarget: 1, invalid: [] });
    expect(row.language).toBe(true);
    expect(row.screen).toBe("clear");
  });

  it("does not count a fact as backed by a passage that no tool returned", () => {
    const row = score("number-03", turn(good));
    expect(row.facts.every(fact => fact.found && !fact.backed)).toBe(true);
    expect(row.citations).toMatchObject({ valid: 1, retrieved: 0 });
    expect(row.screen).toBe("review");
  });

  it("reports missing facts, altered quotations, invented references and the wrong language", () => {
    const missing = score("number-03", turn("The board compared 34,000 meters [SL-104 §2 | \"35,000 household meters\"] and [SL-104 §7].", read));
    expect(missing.facts.map(fact => fact.found)).toEqual([true, false]);
    expect(missing.citations.invalid.map(row => row.reason)).toEqual([
      "Quotation differs from the original passage.", "No matching paragraph or segment start."]);
    const arabic = score("number-03", turn("قارن المجلس 34,000 عداد، وغابت قراءات 4,600 عداد [SL-104 §2].", read));
    expect(arabic.language).toBe(false);
    expect(arabic.screen).toBe("review");
  });

  it("ignores quotations and names when it judges the language", () => {
    const row = score("question-01", turn("It was three percent at 00:08 [SL-106 00:08 | سليم عادل | \"وجدنا انخفاضًا قدره ثلاثة في المئة فقط\"]. " +
      "He said “عندما قارنّا العدادات التي أرسلت قراءات في الشهرين وجدنا انخفاضًا قدره ثلاثة في المئة فقط”.", { retrieved: ["[SL-106 00:08 | سليم عادل]"] }));
    expect(row.language).toBe(true);
  });

  it("points at possible prohibited conclusions instead of judging them", () => {
    const row = score("attribution-01", turn("Mira Rami told Harbor Dispatch and the council [SL-105 §1].", { retrieved: ["[SL-105 §1]"] }));
    expect(row.prohibited).toEqual([{ text: "Rami told Harbor Dispatch.", suspected: true }]);
    expect(row.screen).toBe("review");
  });

  it("checks the order of dates", () => {
    const dates = ["June 12", "June 15", "June 18", "June 21", "June 22"];
    expect(score("chronology-01", turn(dates.join(", ") + " are the dates the sources were published.")).sequence).toBe(true);
    expect(score("chronology-01", turn(dates.toReversed().join(", ") + " are the dates the sources were published.")).sequence).toBe(false);
  });

  it("finds evidence and references from outside the scope", () => {
    const leak = score("isolation-01", turn("Six stations were open [SL-101 §1].", { retrieved: ["[SL-101 §1]"] }));
    expect(leak.outside).toEqual({ cited: ["[SL-101 §1]"], retrieved: ["[SL-101 §1]"] });
    // Saying that a source is unavailable is not a leak.
    expect(score("isolation-06", turn("المصدر SL-105 غير متاح في النطاق الحالي.")).outside).toEqual({ cited: [], retrieved: [] });
  });

  it("credits evidence retrieved in an earlier turn, separately", () => {
    const first = turn("Three percent [SL-106 00:08 | سليم عادل].", { retrieved: ["[SL-106 00:08 | سليم عادل]"] });
    const row = score("followup-01", first, turn("Salim Adel said it [SL-106 00:08 | سليم عادل]."));
    expect(row.citations).toMatchObject({ total: 1, valid: 1, retrieved: 0, earlier: 1 });
    expect(row.facts[0]).toMatchObject({ found: true, backed: true });
  });

  it("scores comparisons through the application's own checks", () => {
    const S = (text: string, ref: string) => ({ text, evidence: [{ ref }] });
    const answer = JSON.stringify({
      summary: [S("The board says use fell 12 percent and credits its tariff.", "[SL-104 §1]")],
      findings: [], claims: [
        { source: "SL-104", statements: [S("The board says use fell 12 percent.", "[SL-104 §1]")] },
        { source: "SL-106", statements: [S("Salim Adel says 3 percent among meters with readings in both months.", "[SL-106 00:08 | سليم عادل]")] },
        { source: "SL-110", statements: [S("The sample cannot attribute changes to a tariff.", "[SL-110 §3]")] },
      ], agreements: [], gaps: [],
      conflicts: [{ topic: "Size", positions: [S("12 percent.", "[SL-104 §1]"), S("3 percent.", "[SL-106 00:08 | سليم عادل]")] }],
    });
    const retrieved = ["[SL-104 §1]", "[SL-106 00:08 | سليم عادل]", "[SL-110 §3]"];
    expect(score("report-03", turn(answer, { retrieved }))).toMatchObject({ report: "ready", conflicts: 1, screen: "clear", language: true });
    expect(score("report-03", turn(answer, { retrieved: retrieved.slice(1) }))).toMatchObject({ report: "incomplete", screen: "review" });
    expect(score("report-03", turn("Sorry, no JSON."))).toMatchObject({ report: "invalid", screen: "review" });
  });

  it.each(["failed", "stopped", "blocked"] as const)("keeps a %s turn out of the accuracy figures", status => {
    expect(score("number-03", turn("", { status, error: "x" })).screen).toBe("not scored");
  });
});

describe("statements of an answer", () => {
  it("attaches each reference to the sentence before it", () => {
    const rows = claimsOf("Six were open [SL-102 00:12 | Nadia Saleh]. Rami said eight [SL-105 §1] [SL-105 §2].\n- A bus runs. It is late [SL-108 §2].", false);
    expect(rows.map(row => [row.text, row.references])).toEqual([
      ["Six were open.", ["[SL-102 00:12 | Nadia Saleh]"]],
      ["Rami said eight.", ["[SL-105 §1]", "[SL-105 §2]"]],
      ["A bus runs.", []],
      ["It is late.", ["[SL-108 §2]"]],
    ]);
  });
  it("moves a reference written after the full stop to the sentence it follows", () => {
    expect(claimsOf("Six were open. [SL-101 §1] Eight were claimed. [SL-105 §1]", false).map(row => row.references))
      .toEqual([["[SL-101 §1]"], ["[SL-105 §1]"]]);
  });
});

describe("scoring a run", () => {
  const run = (kind: Run["kind"]): Run => runSchema.parse({
    version: 1, id: "test", kind, startedAt: "2026-12-27T00:00:00.000Z", dataset: "x", commit: "y",
    provider: { name: "P", model: null },
    results: [
      { case: "number-03", startedAt: null, turns: [turn(good, read)] },
      { case: "number-05", startedAt: null, turns: [turn("", { status: "failed", error: "limit" })] },
    ],
  });

  it("separates failures from answers and counts what was never run", () => {
    const { summary } = scoreRun(run("provider"));
    expect(summary).toMatchObject({ cases: cases.length, answered: 1, failed: 1, notRun: cases.length - 2 });
    expect(summary.facts).toMatchObject({ hits: 2, total: 2 });
  });

  it("refuses to give accuracy figures for scripted answers", () => {
    expect(() => scoreRun(run("scripted"))).toThrow("scripted");
    expect(scoreRun(run("scripted"), { plumbing: true }).summary.answered).toBe(1);
  });

  it("rejects results that carry anything beyond the agreed fields", () => {
    expect(resultSchema.safeParse({ case: "number-03", startedAt: null, turns: [turn(good)], account: "me@example.com" }).success).toBe(false);
  });

  it("gives an interval that stays honest for small samples", () => {
    expect(wilson(3, 3)![0]).toBeLessThan(0.5);
    expect(wilson(0, 0)).toBeNull();
    const [low, high] = wilson(80, 90)!;
    expect([low, high].map(value => Math.round(value * 100))).toEqual([81, 94]);
  });
});
