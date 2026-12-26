import { scopeOf, cases } from "./dataset";
import { claimsOf } from "./score";
import type { Review, Run } from "./schema";

// An empty form for a reviewer: every statement of every answer, in order, with nothing decided.
export function reviewForm(run: Run, reviewer: Review["reviewer"]): Review {
  return {
    run: run.id, reviewer,
    cases: Object.fromEntries(run.results.flatMap(result => {
      const row = cases.find(item => item.id === result.case);
      const last = result.turns.at(-1)!;
      if (!row || last.status !== "done") return [];
      return [[row.id, {
        outcome: null, behavior: null,
        statements: claimsOf(last.answer, row.surface === "compare", scopeOf(row)).map(({ text }) => ({ text, label: null })),
      }]];
    })),
  };
}
