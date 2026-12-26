import { z } from "zod";
import { languages, type Source } from "./source";
import { metadata, passage, sourceEvidence, timestamp, type Passage } from "./evidence";
import { normalize, searchable } from "./entities";

export const searchInput = z.strictObject({
  query: z.string().trim().min(1).max(100)
    .describe("Keywords, a phrase, topic or SL- source ID in English or Arabic."),
  language: z.enum(languages).optional(),
  limit: z.number().int().min(1).max(8).optional(),
});

const maxPassages = 5;

export const searchOutput = z.strictObject({
  synthetic: z.literal(true),
  total: z.number().int().nonnegative(),
  results: z.array(metadata.extend({
    excerpt: z.string().min(1).max(1000),
    timestamp: timestamp.optional(),
    passages: z.array(passage).min(1).max(maxPassages),
    truncated: z.boolean(),
  }).refine(row =>
    row.passages.every(p => ("timestamp" in p) === (row.kind === "Video transcript")) &&
    row.passages.some(p => p.text === row.excerpt && ("timestamp" in p ? p.timestamp : undefined) === row.timestamp),
  "Expected a primary excerpt and passages from the same source format")).max(8),
});

// Fall back to all significant words across fields, never to any one word.
// Keep the vocabulary narrow so "noon" cannot match "afternoon".
const filler = new Set(["what", "do", "the", "sources", "say", "report", "about", "ماذا", "تقول", "المصادر", "عن"]);
function words(value: string) {
  return (searchable(value).match(/[\p{L}\p{N}]+/gu) ?? []).map(word =>
    ["export", "exported", "delivered"].includes(word) ? "output" : word);
}

function context(rows: Passage[], hits: number[]) {
  // Prioritize actual matches, then nearby statements, preferring the reply
  // after a question on ties. Restore source order before returning evidence.
  const chosen = new Set(hits.slice(0, maxPassages));
  for (let distance = 1; distance < rows.length && chosen.size < maxPassages; distance++) {
    for (const hit of hits) {
      for (const index of [hit + distance, hit - distance]) {
        if (rows[index] && chosen.size < maxPassages) chosen.add(index);
      }
    }
  }
  return rows.filter((_, i) => chosen.has(i));
}

export function matchSource(source: Source, term: string) {
  const literal = normalize(term);
  if (!literal) return;
  const query = searchable(literal);
  const matches = (value: string) => normalize(value).includes(literal) || searchable(value).includes(query);
  const { passages: rows, ...details } = sourceEvidence(source);
  const fields = [details.id, details.title, details.publisher, details.topic];
  const hits = rows.flatMap((row, i) => matches(row.text) ? [i] : []);
  if (!hits.length && !fields.some(matches)) {
    const terms = words(query).filter(term => !filler.has(term));
    if (terms.length < 2 || /^sl-\d+$/i.test(query)) return;
    const tokens = rows.map(row => words(row.text));
    const available = new Set([...fields.flatMap(words), ...tokens.flat()]);
    if (!terms.every(term => available.has(term))) return;
    tokens.forEach((passage, index) => {
      if (passage.some(token => terms.includes(token))) hits.push(index);
    });
  }
  if (!hits.length) hits.push(0);
  const primary = rows[hits[0]];
  return {
    ...details,
    excerpt: primary.text,
    ...("timestamp" in primary ? { timestamp: primary.timestamp } : {}),
    passages: context(rows, hits),
    truncated: rows.length > maxPassages,
  };
}

export function searchSources(sources: Source[], input: z.infer<typeof searchInput>) {
  const { query, language, limit = 5 } = searchInput.parse(input);
  const matches = sources.flatMap(source => {
    if (language && language !== source.language) return [];
    const result = matchSource(source, query);
    return result ? [result] : [];
  });
  return searchOutput.parse({ synthetic: true, total: matches.length, results: matches.slice(0, limit) });
}
