import { createHash } from "node:crypto";
import type { Reviewed } from "./results";

// One fingerprint per stored answer and per draft label set. New cases can be added, old ones never change.
export type Preserved = { answers: Record<string, Record<string, string>>; drafts: Record<string, Record<string, string>> };

const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);

function current(runs: Reviewed[]): Preserved {
  const drafts = runs.flatMap(({ run, reviews }) => reviews.filter(review => review.reviewer === "ai-draft").map(review =>
    [run.id, Object.fromEntries(Object.entries(review.cases).map(([id, row]) => [id, digest(row)]))] as const));
  return {
    // A failed request can be asked again, so only answers are kept.
    answers: Object.fromEntries(runs.map(({ run }) => [run.id, Object.fromEntries(run.results
      .filter(result => result.turns.at(-1)!.status === "done").map(result => [result.case, digest(result)]))])),
    drafts: Object.fromEntries(drafts),
  };
}

export function changedSince(stored: Preserved, runs: Reviewed[]) {
  const now = current(runs);
  const differing = (part: keyof Preserved, name: string) => Object.entries(stored[part]).flatMap(([id, rows]) =>
    Object.keys(rows).filter(key => now[part][id]?.[key] !== rows[key]).map(key => `${name} ${key} in ${id}`));
  return [...differing("answers", "answer to"), ...differing("drafts", "draft labels of")];
}

export function preserve(stored: Preserved, runs: Reviewed[]): Preserved {
  const changed = changedSince(stored, runs);
  if (changed.length) throw new Error("Stored evidence was changed: " + changed.join(", ") + ". Restore it from Git.");
  return current(runs);
}
