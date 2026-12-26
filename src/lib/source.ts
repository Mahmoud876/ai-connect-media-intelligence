import { z } from "zod";

export const topics = ["Coastal rail", "Solar energy", "Water supply"] as const;
export const kinds = ["Article", "Video transcript", "Document"] as const;
export const languages = ["en", "ar"] as const;
const text = z.string().trim().min(1).max(1000);
const details = z.object({
  id: z.string().regex(/^SL-\d{3}$/),
  title: text,
  publisher: text,
  date: z.iso.date(),
  topic: z.enum(topics),
  language: z.enum(languages),
  illustration: z.number().int().min(0).max(5),
});
const segment = z.strictObject({
  at: z.string().regex(/^\d{2}:[0-5]\d$/),
  speaker: text,
  text,
});
export const sourceSchema = z.discriminatedUnion("kind", [
  details.extend({
    kind: z.literal("Video transcript"),
    segments: z.array(segment).min(2).max(20)
      .refine(rows => rows.every((row, i) => i === 0 || row.at > rows[i - 1].at), "Expected increasing timestamps"),
  }).strict(),
  details.extend({
    kind: z.enum(["Article", "Document"]),
    paragraphs: z.array(text).min(2).max(12),
  }).strict(),
]);

export type Source = z.infer<typeof sourceSchema>;
export const collectionSchema = z.array(sourceSchema).refine(
  rows => new Set(rows.map(row => row.id)).size === rows.length, "Duplicate source ID",
);
