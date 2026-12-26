import { analysisPrompt } from "../../src/lib/analysis";
import { scopeValue } from "../../src/lib/scope";
import { scopeOf } from "./dataset";
import type { Case } from "./schema";

// What the evaluation page needs to ask a case. The expected answer never leaves the server.
export function taskOf(row: Case) {
  const { scope } = row;
  return {
    id: row.id, category: row.category, language: row.language, surface: row.surface, library: row.library,
    scope: scope === "library" ? scopeValue("library", []) : "selected" in scope ? scopeValue("selected", scope.selected)
      : scopeValue("current", [], scope.current),
    questions: row.surface === "compare" ? [analysisPrompt(scopeOf(row).map(source => source.id), row.language)] : row.turns,
  };
}
export type Task = ReturnType<typeof taskOf>;
