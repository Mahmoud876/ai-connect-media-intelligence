import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cases, scopeOf } from "../evals/lib/dataset";
import { itemsOf, readRuns, renderChecks, renderRun } from "../evals/lib/results";
import { reviewSchema, runSchema, type Run } from "../evals/lib/schema";
import { claimsOf } from "../evals/lib/score";

const root = join(import.meta.dirname, "..", "evals");
const read = (...path: string[]) => readFileSync(join(root, ...path), "utf8").replaceAll("\r", "");
const runs = readRuns(root);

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
    expect(page).toContain(`${cases.length - 1} of ${cases.length} cases have not been asked`);
  });
  it("say when the cases changed after the answers were given", () => {
    expect(renderRun({ ...run, dataset: "0000" }, [])).toContain("The cases have changed since");
    expect(renderRun(run, [])).not.toContain("The cases have changed since");
  });
  it("pair every labeled statement with the passages it cites", () => {
    const items = itemsOf(run, reviews[0]);
    expect(items).toHaveLength(90);
    expect(items.every(item => item.cites.every(cite => /^SL-\d{3} (§\d+|\d{2}:\d{2})$/.test(cite)))).toBe(true);
  });
});
