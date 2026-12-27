import { z } from "zod";
import { kinds, languages, topics, type Source } from "./source";

export const sourceId = z.string().regex(/^SL-\d{3}$/);
export const timestamp = z.string().regex(/^\d{2}:[0-5]\d$/);
const text = z.string().min(1).max(1000);
export const metadata = z.strictObject({
  id: sourceId, title: text, publisher: text, date: z.iso.date(),
  kind: z.enum(kinds), topic: z.enum(topics), language: z.enum(languages),
});
export const transcriptPassage = z.strictObject({ text, timestamp, speaker: text });
export const paragraph = z.strictObject({ text, paragraph: z.number().int().min(1).max(12) });
export const passage = z.union([transcriptPassage, paragraph]);
export type Passage = z.infer<typeof passage>;
export const transcript = metadata.extend({
  kind: z.literal("Video transcript"),
  passages: z.array(transcriptPassage).min(2).max(20),
});
export const evidence = z.discriminatedUnion("kind", [
  transcript,
  metadata.extend({
    kind: z.enum(["Article", "Document"]),
    passages: z.array(paragraph).min(2).max(12),
  }),
]);

// Sources in scope that the content guard left out of a tool result. Only their IDs are ever given.
export const withheld = z.array(sourceId).min(1).max(64).optional();

export function reference({ id, title, publisher, date, kind, topic, language }: Source) {
  return { id, title, publisher, date, kind, topic, language };
}

// The only order the app gives for publications. Dates come from the records, never from a model.
export function byPublication(a: { date: string; id: string }, b: { date: string; id: string }) {
  return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
}

export function sourceEvidence(source: Source) {
  const details = reference(source);
  if (source.kind === "Video transcript") {
    return {
      ...details, kind: source.kind,
      passages: source.segments.map(({ text, at, speaker }) => ({ text, timestamp: at, speaker })),
    };
  }
  return {
    ...details, kind: source.kind,
    passages: source.paragraphs.map((text, i) => ({ text, paragraph: i + 1 })),
  };
}
