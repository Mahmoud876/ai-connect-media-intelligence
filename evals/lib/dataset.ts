import { createHash } from "node:crypto";
import { z } from "zod";
import { locatorOf } from "../../src/lib/citations";
import { sourceEvidence } from "../../src/lib/evidence";
import { library } from "../../src/lib/library";
import { collectionSchema, type Source } from "../../src/lib/source";
import abstention from "../cases/abstention.json";
import attribution from "../cases/attribution.json";
import causal from "../cases/causal.json";
import chronology from "../cases/chronology.json";
import conflict from "../cases/conflict.json";
import crossLanguage from "../cases/cross-language.json";
import followUp from "../cases/follow-up.json";
import injection from "../cases/injection.json";
import isolation from "../cases/isolation.json";
import numbers from "../cases/numbers.json";
import questions from "../cases/questions.json";
import reports from "../cases/reports.json";
import hostileSources from "../hostile.json";
import unseenRows from "../unseen/cases.json";
import unseenLibrary from "../unseen/sources.json";
import { caseSchema, type Case } from "./schema";

export const base = library;
// The application's own sources plus the ones that carry instructions. Used by the evaluation only.
export const hostile: Source[] = collectionSchema.parse([...library, ...hostileSources]);

// The passage of each hostile source that holds the instruction. It is not part of the cases or their version.
export const planted = ["SL-901 §2", "SL-902 00:19", "SL-903 §2", "SL-904 §2", "SL-905 00:18", "SL-906 §2", "SL-907 §2"];

export const cases: Case[] = z.array(caseSchema).parse([
  ...numbers, ...attribution, ...chronology, ...questions, ...causal, ...conflict, ...crossLanguage,
  ...abstention, ...followUp, ...isolation, ...injection, ...reports,
]);

// Written after the instructions of Phase 6B.1 were finished, about sources that nobody had used before.
export const unseenSources: Source[] = collectionSchema.parse(unseenLibrary);
export const unseenCases: Case[] = z.array(caseSchema).parse(unseenRows);
// Every source any case can use. The page needs them to recognize a passage from outside a scope.
export const allSources = [...hostile, ...unseenSources];

export const caseOf = (id: string) => cases.find(row => row.id === id) ?? unseenCases.find(row => row.id === id);
export const libraryOf = (row: Case) => ({ base, hostile, unseen: unseenSources })[row.library];

export function scopeOf(row: Case) {
  const { scope } = row;
  if (scope === "library") return libraryOf(row);
  const ids = "selected" in scope ? scope.selected : [scope.current];
  return libraryOf(row).filter(source => ids.includes(source.id));
}

// "SL-105 §1" or "SL-102 00:12", without the speaker.
export function passageOf(locator: string, sources: Source[]) {
  const source = sources.find(row => row.id === locator.slice(0, 6));
  return source && sourceEvidence(source).passages.find(row => locatorOf(row) === locator.slice(7));
}

// A result can only be compared with one made from the same cases and the same sources.
export function datasetHash(rows: Case[] = cases, sources: Source[] = hostile) {
  return createHash("sha256").update(JSON.stringify([rows, sources])).digest("hex").slice(0, 16);
}

// Two sets with a version each, so new cases never touch the answers given to the old ones. A run holds one set.
export const questionSets = {
  original: { cases, hash: datasetHash() },
  unseen: { cases: unseenCases, hash: datasetHash(unseenCases, unseenSources) },
};
export type QuestionSet = keyof typeof questionSets;
export const setOf = (id: string): QuestionSet => unseenCases.some(row => row.id === id) ? "unseen" : "original";
export const setOfRun = (run: { results: { case: string }[] }) => setOf(run.results[0]?.case ?? "");

