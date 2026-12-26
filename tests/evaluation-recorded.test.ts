import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analysisSchema, checkAnalysis, statementsOf } from "../src/lib/analysis";
import { formatReference } from "../src/lib/citations";
import { sourceEvidence } from "../src/lib/evidence";
import { library } from "../src/lib/library";
import { createReport, toMarkdown } from "../src/lib/report";
import { readReport } from "../evals/lib/recorded";

const files = { "rail-english": 31, "rail-arabic": 33, "water-english": 26 };
const open = (name: string) => readFileSync(`evals/recorded/${name}.md`, "utf8");

// Differences that say nothing about the AI text: the title, the creation date, whether a quotation was
// attached (the file only says that it matched) and the spacing of the passage count, which changed later.
const comparable = (text: string) => text.replace(/\r/g, "").split("\n").slice(3).join("\n")
  .replace(/ \((?:Quote matched|الاقتباس مطابق)\)/g, "").replace(/(\d) \/ (\d)/g, "$1/$2").trim();

describe("reports downloaded from the live sessions", () => {
  it.each(Object.entries(files))("%s is read back without losing or changing a word", (name, count) => {
    const text = open(name);
    const { analysis, language, provider, ids } = readReport(text);
    const sources = library.filter(row => ids.includes(row.id));
    const retrieved = sources.flatMap(row => sourceEvidence(row).passages.map(passage => formatReference(row.id, passage)));
    expect(provider).toEqual({ name: "Grok", model: "grok-4.6" });
    const statements = statementsOf(checkAnalysis(analysisSchema.parse(analysis), sources, retrieved));
    expect(statements).toHaveLength(count);
    // What the application said about all of them at the time.
    expect(statements.every(row => row.status === "matched")).toBe(true);
    const again = toMarkdown(createReport({ id: name, createdAt: "2026-12-26T12:00:00.000Z", language, provider: { name: "Grok", model: "grok-4.6" }, sources, retrieved, analysis }));
    expect(comparable(again)).toBe(comparable(text));
  });
});
