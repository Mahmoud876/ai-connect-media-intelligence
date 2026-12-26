import { z } from "zod";
import { kinds, languages, topics, type Source } from "./source";

export const searchInput = z.strictObject({
  query: z.string().trim().min(1).max(100)
    .describe("One literal word, phrase, topic or SL- source ID in English or Arabic."),
  language: z.enum(languages).optional(),
  limit: z.number().int().min(1).max(8).optional(),
});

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
    excerpt: z.string().min(1).max(1000),
    timestamp: z.string().regex(/^\d{2}:[0-5]\d$/).optional(),
  })).max(8),
});

function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[\u0640\u064b-\u065f\u0670]/g, "");
}

export function matchSource(source: Source, term: string) {
  const query = normalize(term.trim());
  if (term.trim() && !query) return;
  const matches = (value: string) => normalize(value).includes(query);
  const { id, title, publisher, date, kind, topic, language } = source;
  const metadata = { id, title, publisher, date, kind, topic, language };
  const passages = source.kind === "Video transcript"
    ? source.segments.map(row => ({ excerpt: row.text, timestamp: row.at }))
    : source.paragraphs.map(excerpt => ({ excerpt }));
  const hit = passages.find(row => matches(row.excerpt));
  if (!hit && ![id, title, publisher, topic].some(matches)) return;
  return { ...metadata, ...(hit ?? passages[0]) };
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
