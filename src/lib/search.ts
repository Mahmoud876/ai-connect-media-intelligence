import { z } from "zod";
import { kinds, languages, topics, type Source } from "./source";

export const searchInput = z.strictObject({
  query: z.string().trim().min(1).max(100)
    .describe("Keywords, a phrase, topic or SL- source ID in English or Arabic."),
  language: z.enum(languages).optional(),
  limit: z.number().int().min(1).max(8).optional(),
});

const maxPassages = 5;
const text = z.string().min(1).max(1000);
const time = z.string().regex(/^\d{2}:[0-5]\d$/);
const transcriptPassage = z.strictObject({ text, timestamp: time, speaker: text });
const paragraph = z.strictObject({ text, paragraph: z.number().int().min(1).max(12) });
type Passage = z.infer<typeof transcriptPassage> | z.infer<typeof paragraph>;

export const searchOutput = z.strictObject({
  synthetic: z.literal(true),
  total: z.number().int().nonnegative(),
  results: z.array(z.strictObject({
    id: z.string().regex(/^SL-\d{3}$/),
    title: z.string().min(1).max(1000),
    publisher: z.string().min(1).max(1000),
    date: z.iso.date(),
    kind: z.enum(kinds),
    topic: z.enum(topics),
    language: z.enum(languages),
    excerpt: text,
    timestamp: time.optional(),
    passages: z.array(z.union([transcriptPassage, paragraph])).min(1).max(maxPassages),
    truncated: z.boolean(),
  }).refine(row =>
    row.passages.every(p => ("timestamp" in p) === (row.kind === "Video transcript")) &&
    row.passages.some(p => p.text === row.excerpt && ("timestamp" in p ? p.timestamp : undefined) === row.timestamp),
  "Expected a primary excerpt and passages from the same source format")).max(8),
});

function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[\u0640\u064b-\u065f\u0670]/g, "");
}

// Fall back to all significant words across fields, never to any one word.
// Keep the vocabulary narrow so "noon" cannot match "afternoon".
const filler = new Set(["what", "do", "the", "sources", "say", "report", "about", "ماذا", "تقول", "المصادر", "عن"]);
function words(value: string) {
  return (normalize(value).match(/[\p{L}\p{N}]+/gu) ?? []).map(word =>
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
  const query = normalize(term.trim());
  if (!query) return;
  const { id, title, publisher, date, kind, topic, language } = source;
  const metadata = { id, title, publisher, date, kind, topic, language };
  const rows: Passage[] = source.kind === "Video transcript"
    ? source.segments.map(row => ({ text: row.text, timestamp: row.at, speaker: row.speaker }))
    : source.paragraphs.map((text, i) => ({ text, paragraph: i + 1 }));
  const fields = [id, title, publisher, topic];
  const hits = rows.flatMap((row, i) => normalize(row.text).includes(query) ? [i] : []);
  if (!hits.length && !fields.some(field => normalize(field).includes(query))) {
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
    ...metadata,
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
