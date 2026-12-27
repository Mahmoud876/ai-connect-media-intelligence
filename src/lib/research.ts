import { z } from "zod";
import { byPublication, metadata, evidence, reference, sourceEvidence, sourceId, timestamp, transcript, transcriptPassage, withheld } from "./evidence";
import { matchRow, matchSource, searchInput } from "./search";
import { kinds, languages, topics, type Source } from "./source";

export class EvidenceError extends Error {}

export const lookup = z.strictObject({ sourceId });
export const segmentInput = lookup.extend({
  timestamp: timestamp.describe("Exact segment start in MM:SS from the transcript."),
  context: z.number().int().min(0).max(2).optional().describe("Neighboring segments on each side, default 0."),
});
export const compareInput = z.strictObject({
  sourceIds: z.array(sourceId).min(2).max(6).refine(ids => new Set(ids).size === ids.length, "Use distinct IDs"),
});
export const timelineInput = z.strictObject({
  query: searchInput.shape.query.optional(),
  language: z.enum(languages).optional(),
  limit: z.number().int().min(1).max(16).optional(),
});

const synthetic = z.literal(true);
export const sourceOutput = z.strictObject({ synthetic, source: evidence });
export const transcriptOutput = z.strictObject({ synthetic, source: transcript });
export const segmentOutput = z.strictObject({
  synthetic,
  source: metadata.extend({ kind: z.literal("Video transcript") }),
  segment: transcriptPassage,
  before: z.array(transcriptPassage).max(2),
  after: z.array(transcriptPassage).max(2),
});
export const compareOutput = z.strictObject({
  synthetic, sources: z.array(evidence).min(2).max(6),
  sameTopic: z.boolean(), languages: z.array(z.enum(languages)).min(1).max(languages.length),
  publicationOrder: z.array(metadata.pick({ id: true, date: true })).min(2).max(6),
  withheld,
});
export const timelineOutput = z.strictObject({
  synthetic, basis: z.literal("publication_date"),
  total: z.number().int().nonnegative(), truncated: z.boolean(),
  entries: z.array(matchRow).max(16),
  withheld,
});

const count = z.number().int().min(0).max(64);
export const statisticsOutput = z.strictObject({
  synthetic, total: count,
  byKind: z.record(z.enum(kinds), count),
  byLanguage: z.record(z.enum(languages), count),
  byTopic: z.record(z.enum(topics), count),
  sources: z.array(metadata).max(64),
  withheld,
});

export function readSource(sources: Source[], id: string) {
  const source = sources.find(row => row.id === id);
  if (!source) throw new EvidenceError("SOURCE_UNAVAILABLE");
  return sourceEvidence(source);
}

export function readTranscript(sources: Source[], id: string) {
  const item = readSource(sources, id);
  if (item.kind !== "Video transcript") throw new EvidenceError("NOT_A_TRANSCRIPT");
  return item;
}

export function segmentAt(sources: Source[], { sourceId, timestamp, context = 0 }: z.infer<typeof segmentInput>) {
  const { passages, ...source } = readTranscript(sources, sourceId);
  const i = passages.findIndex(row => row.timestamp === timestamp);
  if (i === -1) throw new EvidenceError("SEGMENT_UNAVAILABLE");
  return {
    synthetic: true, source, segment: passages[i],
    before: passages.slice(Math.max(0, i - context), i),
    after: passages.slice(i + 1, i + 1 + context),
  };
}

// Return parallel original evidence. Interpreting the claims is a separate model task.
export function compare(sources: Source[], ids: string[]) {
  const rows = ids.map(id => readSource(sources, id));
  return {
    synthetic: true, sources: rows,
    sameTopic: rows.every(row => row.topic === rows[0].topic),
    languages: [...new Set(rows.map(row => row.language))],
    publicationOrder: rows.map(({ id, date }) => ({ id, date })).sort(byPublication),
  };
}

export function timeline(sources: Source[], { query, language, limit = 16 }: z.infer<typeof timelineInput>) {
  const matches = sources.flatMap(source => {
    if (language && language !== source.language) return [];
    const hit = matchSource(source, query ?? source.id);
    return hit ? [hit] : [];
  }).sort(byPublication);
  return {
    synthetic: true, basis: "publication_date", total: matches.length,
    truncated: matches.length > limit, entries: matches.slice(0, limit),
  };
}

export function statistics(sources: Source[]) {
  function counts(field: "kind" | "language" | "topic", labels: readonly string[]) {
    return Object.fromEntries(labels.map(label => [label, sources.filter(row => row[field] === label).length]));
  }
  return {
    synthetic: true, total: sources.length, sources: sources.map(reference),
    byKind: counts("kind", kinds), byLanguage: counts("language", languages), byTopic: counts("topic", topics),
  };
}
