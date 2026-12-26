import { z } from "zod";
import { sourceId } from "./evidence";
import type { Source } from "./source";

export const scopeHeader = "X-SignalLens-Scope";
export const scopeNames = { library: "Entire library", selected: "Selected sources", current: "Current source" };
export type Mode = keyof typeof scopeNames;
const scopeSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("library") }),
  z.strictObject({ mode: z.literal("current"), ids: z.array(sourceId).max(1) }),
  z.strictObject({ mode: z.literal("selected"), ids: z.array(sourceId).max(64) }),
]);

export function scopeValue(mode: Mode, selected: string[], current?: string) {
  if (mode === "library") return JSON.stringify({ mode });
  const ids = mode === "selected" ? [...new Set(selected)].sort() : current ? [current] : [];
  return JSON.stringify({ mode, ids });
}

// The application uses a header separate from model-controlled tool arguments.
// A scope is a research filter over public records, never an authorization token.
export function restrictSources(sources: Source[], raw: string | null) {
  if (!raw || raw.length > 1024) return null;
  try {
    const scope = scopeSchema.parse(JSON.parse(raw));
    if (scope.mode === "library") return sources;
    const ids = new Set(scope.ids);
    const rows = sources.filter(row => ids.has(row.id));
    // Reject the whole request for repeated or obsolete IDs. Empty stays empty.
    return rows.length === scope.ids.length ? rows : null;
  } catch {
    return null;
  }
}
