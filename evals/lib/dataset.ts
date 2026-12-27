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

export const libraryOf = (row: Case) => row.library === "hostile" ? hostile : base;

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
export function datasetHash(rows: Case[] = cases) {
  return createHash("sha256").update(JSON.stringify([rows, hostile])).digest("hex").slice(0, 16);
}
