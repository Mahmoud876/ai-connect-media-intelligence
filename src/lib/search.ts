import { z } from "zod";
import { languages, type Source } from "./source";
import { metadata, passage, sourceEvidence, timestamp, withheld, type Passage } from "./evidence";
import { normalize, searchable } from "./entities";

export const searchInput = z.strictObject({
  query: z.string().trim().min(1).max(100)
    .describe("Keywords, a phrase, topic or SL- source ID in English or Arabic."),
  language: z.enum(languages).optional(),
  limit: z.number().int().min(1).max(8).optional(),
});

const maxPassages = 5;

// Highest priority first. Keep these labels in tool output to explain each match.
const reasons = ["source_id", "title", "passage", "metadata", "terms_in_passage", "distributed_terms",
  "partial_terms"] as const;

// One matching source. Each tool sets its own limit on how many it returns.
export const matchRow = metadata.extend({
  matchedBy: z.enum(reasons),
  unmatchedTerms: z.array(z.string().min(1).max(100)).min(1).max(50).optional(),
  excerpt: z.string().min(1).max(1000),
  timestamp: timestamp.optional(),
  passages: z.array(passage).min(1).max(maxPassages),
  truncated: z.boolean(),
}).refine(row => (row.matchedBy === "partial_terms") === Boolean(row.unmatchedTerms),
"Partial matches must name the missing terms").refine(row =>
  row.passages.every(p => ("timestamp" in p) === (row.kind === "Video transcript")) &&
  row.passages.some(p => p.text === row.excerpt && ("timestamp" in p ? p.timestamp : undefined) === row.timestamp),
"Expected a primary excerpt and passages from the same source format");

export const searchOutput = z.strictObject({
  synthetic: z.literal(true),
  total: z.number().int().nonnegative(),
  results: z.array(matchRow).max(8),
  withheld,
});

const filler = new Set(["what", "do", "the", "sources", "say", "report", "about", "ماذا", "تقول", "المصادر", "عن"]);
// Too common to support a match on their own or to be reported as missing.
const grammar = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "did", "does", "for", "from", "had", "has", "have", "how", "in",
  "is", "it", "of", "on", "or", "that", "there", "this", "to", "was", "were", "when", "where", "which", "who", "why", "with",
  "في", "من", "على", "إلى", "هل", "ما", "هو", "هي", "كم", "كيف", "متى", "أين", "لماذا", "أن", "إن", "أو", "مع", "هذا", "هذه",
].map(normalize));
function words(value: string) {
  return value.match(/[\p{L}\p{N}]+/gu) ?? [];
}

// The part after an explicit definite article, with or without attached clitics.
function definite(word: string) {
  return /^[وف]?(?:[بك]?ال|لل)(\p{Script=Arabic}{3,})$/u.exec(word)?.[1];
}

function sameWord(a: string, b: string) {
  if (a === b) return true;
  const stem = definite(a);
  if (stem && stem === definite(b)) return true;
  // Require a whole counterpart. Do not stem both words to an ambiguous root.
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  if (short.length < 3 || !/^\p{Script=Arabic}+$/u.test(short)) return false;
  return (long.endsWith(short) && /^[وف]?(?:[بكل]?(?:ال)?|لل)$/u.test(long.slice(0, -short.length))) ||
    (short.startsWith("ال") && long.replace(/^[وف]?لل/u, "ال") === short);
}

function phrase(tokens: string[], query: string[]) {
  return query.length > 0 && tokens.some((_, i) =>
    i + query.length <= tokens.length && query.every((term, j) => sameWord(tokens[i + j], term)));
}

function concept(word: string) {
  return ["export", "exported", "delivered"].includes(word) ? "output" : word;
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
  const { passages: rows, ...details } = sourceEvidence(source);
  const hits: number[] = [];
  let matchedBy: typeof reasons[number];
  let unmatchedTerms: string[] | undefined;
  if (/^sl-\d*$/i.test(literal)) {
    if (literal !== "sl-" && literal !== source.id.toLowerCase()) return;
    matchedBy = literal === "sl-" ? "metadata" : "source_id";
  } else {
    const raw = words(literal);
    const expanded = words(searchable(literal));
    const matches = (value: string) =>
      phrase(words(searchable(value)), expanded) || phrase(words(normalize(value)), raw);
    rows.forEach((row, i) => { if (matches(row.text)) hits.push(i); });
    if (matches(details.title)) matchedBy = "title";
    else if (hits.length) matchedBy = "passage";
    else if ([details.publisher, details.topic].some(matches)) matchedBy = "metadata";
    else {
      // Complete matches hold every significant term, even across fields. A partial one
      // holds at least two, and two thirds of them, and always names what is missing.
      const spelling = new Map(expanded.filter(term => !filler.has(term)).map(term => [concept(term), term]));
      const terms = [...spelling.keys()];
      if (terms.length < 2) return;
      const coverage = (value: string) => {
        const tokens = words(searchable(value)).map(concept);
        return terms.filter(term => tokens.some(token => sameWord(term, token)));
      };
      const available = new Set([details.title, details.publisher, details.topic].flatMap(coverage));
      const passages = rows.map((row, index) => {
        const found = coverage(row.text);
        found.forEach(term => available.add(term));
        return { index, found };
      });
      // If grammar words are absent, judge the match on the other terms alone.
      const required = available.size === terms.length ? terms : terms.filter(term => !grammar.has(term));
      const missing = required.filter(term => !available.has(term));
      const held = required.length - missing.length;
      if (held < 2 || held * 3 < required.length * 2) return;
      const ranked = passages.map(({ index, found }) => ({ index, count: found.filter(term => required.includes(term)).length }))
        .filter(row => row.count).sort((a, b) => b.count - a.count);
      hits.push(...ranked.map(row => row.index));
      if (missing.length) {
        matchedBy = "partial_terms";
        unmatchedTerms = missing.map(term => spelling.get(term)!);
      } else matchedBy = ranked[0]?.count === required.length ? "terms_in_passage" : "distributed_terms";
    }
  }
  if (!hits.length) hits.push(0);
  const primary = rows[hits[0]];
  return {
    ...details, matchedBy,
    ...(unmatchedTerms ? { unmatchedTerms } : {}),
    excerpt: primary.text,
    ...("timestamp" in primary ? { timestamp: primary.timestamp } : {}),
    passages: context(rows, hits),
    truncated: rows.length > maxPassages,
  };
}

export function rankedSources(sources: Source[], query: string) {
  return sources.flatMap(source => {
    const result = matchSource(source, query);
    return result ? [{ source, result }] : [];
  }).sort(({ result: a }, { result: b }) =>
    reasons.indexOf(a.matchedBy) - reasons.indexOf(b.matchedBy) ||
    b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

export function searchSources(sources: Source[], input: z.infer<typeof searchInput>) {
  const { query, language, limit = 5 } = searchInput.parse(input);
  const matches = rankedSources(sources.filter(row => !language || language === row.language), query)
    .map(row => row.result);
  return searchOutput.parse({ synthetic: true, total: matches.length, results: matches.slice(0, limit) });
}
