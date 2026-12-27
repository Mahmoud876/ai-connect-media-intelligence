import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cases, scopeOf } from "../evals/lib/dataset";
import { changedSince, preserve } from "../evals/lib/preserve";
import { itemsOf, readRuns, renderChecks, renderRun } from "../evals/lib/results";
import { reviewSchema, runSchema, type Run } from "../evals/lib/schema";
import { reviewForm } from "../evals/lib/review";
import { claimsOf, scoreReview } from "../evals/lib/score";

const root = join(import.meta.dirname, "..", "evals");
const read = (...path: string[]) => readFileSync(join(root, ...path), "utf8").replaceAll("\r", "");
const runs = readRuns(root);

describe("stored answers and drafts", () => {
  const stored = JSON.parse(read("preserved.json"));
  it("are the ones that were first saved", () => {
    expect(changedSince(stored, runs)).toEqual([]);
    expect(preserve(stored, runs), "run npm run eval").toEqual(stored);
    expect(Object.keys(stored.answers["baseline-grok-4.6"]).length).toBeGreaterThanOrEqual(70);
    expect(Object.keys(stored.drafts["baseline-grok-4.6"]).length).toBeGreaterThanOrEqual(70);
  });
  it("are named when one is changed, relabeled or removed", () => {
    const copy = structuredClone(runs);
    const baseline = copy.find(({ run }) => run.id === "baseline-grok-4.6")!;
    baseline.run.results[0].turns[0].answer += " ";
    baseline.run.results.splice(3, 1);
    baseline.reviews.find(review => review.reviewer === "ai-draft")!.cases["number-02"].outcome = "incorrect";
    const [first, , , fourth] = runs.find(({ run }) => run.id === "baseline-grok-4.6")!.run.results;
    expect(changedSince(stored, copy)).toEqual([
      `answer to ${first.case} in baseline-grok-4.6`, `answer to ${fourth.case} in baseline-grok-4.6`, "draft labels of number-02 in baseline-grok-4.6"]);
    expect(() => preserve(stored, copy)).toThrow(/changed/);
  });
  it("can grow by new answers but not by failed ones", () => {
    const copy = structuredClone(runs);
    const baseline = copy.find(({ run }) => run.id === "baseline-grok-4.6")!;
    const [sample] = baseline.run.results;
    baseline.run.results = [...baseline.run.results.slice(0, 70), { ...sample, case: "number-90" },
      { ...sample, case: "number-91", turns: [{ ...sample.turns[0], status: "failed" }] }];
    const grown = preserve(stored, copy).answers["baseline-grok-4.6"];
    expect(grown["number-90"]).toMatch(/^[0-9a-f]{16}$/);
    expect(grown["number-91"]).toBeUndefined();
  });
});

describe("committed results", () => {
  it("contain no scripted run", () => {
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.map(({ run }) => run.kind)).not.toContain("scripted");
  });

  it("match what the code computes from the stored answers", () => {
    expect(read("results", "without-ai.md")).toBe(renderChecks(runs));
    for (const { run, reviews } of runs) expect(read("results", run.id + ".md"), run.id).toBe(renderRun(run, reviews));
    expect(readdirSync(join(root, "results")).sort()).toEqual(["without-ai.md", ...runs.map(({ run }) => run.id + ".md")].sort());
  });

  it("have reviews of exactly the statements in the answers", () => {
    for (const file of readdirSync(join(root, "reviews"))) {
      const review = reviewSchema.parse(JSON.parse(read("reviews", file)));
      expect(file).toBe(`${review.run}.${review.reviewer}.json`);
      expect(existsSync(join(root, "runs", review.run + ".json")), file).toBe(true);
      const run = runSchema.parse(JSON.parse(read("runs", review.run + ".json")));
      for (const [id, value] of Object.entries(review.cases)) {
        const row = cases.find(item => item.id === id)!;
        const result = run.results.find(item => item.case === id)!;
        expect(value.statements.map(item => item.text), id).toEqual(
          claimsOf(result.turns.at(-1)!.answer, row.surface === "compare", scopeOf(row)).map(item => item.text));
      }
    }
  });
});

describe("result pages", () => {
  const { run, reviews } = runs.find(item => item.run.kind === "reconstructed")!;
  it("say where the answers come from and who labeled them", () => {
    const page = renderRun(run, reviews);
    expect(page).toContain("Read back from three reports");
    expect(page).toContain("not measured");
    expect(page).toContain("Draft labels by an AI. Not ground truth");
    expect(page).toContain("No person has reviewed this run");
  });
  it("refuse scripted answers", () => {
    expect(() => renderRun({ ...run, kind: "scripted" }, [])).toThrow(/scripted/);
  });
  it("name failed, repeated and missing cases", () => {
    const failed: Run = { ...run, kind: "provider", results: [{ ...run.results[0], attempts: 2, turns: [{ ...run.results[0].turns[0], status: "failed", error: "Connection lost" }] }] };
    const page = renderRun(failed, []);
    expect(page).toContain("Connection lost");
    expect(page).toContain("asked 2 times");
    expect(page).toContain(`${cases.length - 1} of ${cases.length} cases have not been asked: `);
    expect(page).toContain("injection-10");
  });
  it("say when the cases changed after the answers were given", () => {
    expect(renderRun({ ...run, dataset: "0000" }, [])).toContain("The cases have changed since");
    expect(renderRun(run, [])).not.toContain("The cases have changed since");
  });
  it("keep statements without a reference apart from the share that is supported", () => {
    const answer = "Nothing cited here. Rami told the council [SL-105 §1]. It rained [SL-105 §2].";
    const one: Run = { ...run, results: [{ case: "attribution-01", startedAt: null, turns: [{ ...run.results[0].turns[0], answer }] }] };
    const form = reviewForm(one, "human");
    const [first, second, third] = form.cases["attribution-01"].statements;
    first.label = "contradicted"; first.error = "detail";
    second.label = "supported";
    expect(scoreReview(form, one)).toMatchObject({ statements: 1, labels: { supported: 1, contradicted: 0 }, unlabeled: 1, bare: { total: 1, wrong: 1 }, errors: [["detail", { cited: 0, bare: 1 }]] });
    third.label = "insufficient";
    expect(scoreReview(form, one)).toMatchObject({ statements: 2, labels: { insufficient: 1 }, unlabeled: 0, errors: [["detail", { cited: 0, bare: 1 }], ["other", { cited: 1, bare: 0 }]] });
    // Rule checks compare a statement with its passages, so they only get statements that cite some.
    expect(itemsOf(one, form).map(item => item.label)).toEqual(["supported", "insufficient"]);
  });
  it("pair every labeled statement with the passages it cites", () => {
    const items = itemsOf(run, reviews[0]);
    expect(items).toHaveLength(90);
    expect(items.every(item => item.cites.every(cite => /^SL-\d{3} (§\d+|\d{2}:\d{2})$/.test(cite)))).toBe(true);
  });
});
