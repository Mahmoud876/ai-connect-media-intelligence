import { analysisInstructions } from "../../src/lib/analysis";
import { instructions, replyLanguage } from "../../src/lib/policy";
import type { Task } from "../lib/tasks";

// The same words as src/components/assistant.tsx and src/components/use-analysis.ts. A test compares them.
export function requestOf({ surface, scope }: Pick<Task, "surface" | "scope">, session: string) {
  return surface === "compare" ? `${analysisInstructions} Session: ${session}.`
    : `${instructions} Scope: ${scope}. Session: ${session}. If the scope is empty, say no sources are available. ${replyLanguage}`;
}
