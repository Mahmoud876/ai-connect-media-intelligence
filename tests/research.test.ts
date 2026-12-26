import { describe, expect, it } from "vitest";
import { library } from "../src/lib/library";
import { readSource, readTranscript, segmentAt, compare, timeline, timelineOutput, statistics } from "../src/lib/research";
import { restrictSources, scopeValue } from "../src/lib/scope";
import { searchSources } from "../src/lib/search";
import { entityNames, searchable } from "../src/lib/entities";

describe("bilingual entities", () => {
  it.each(entityNames)("maps %s in both directions without translating evidence", (en, ar) => {
    expect(searchable(en)).toBe(searchable(ar));
    const results = searchSources(library, { query: en, limit: 8 });
    expect(results).toEqual(searchSources(library, { query: ar, limit: 8 }));
    expect(new Set(results.results.map(row => row.language))).toEqual(new Set(["en", "ar"]));
  });

  it("preserves diacritics in evidence, recognizes conjunctions, respects the language filter", () => {
    const { results } = searchSources(library, { query: "سُوق الشَّرْق", language: "ar" });
    expect(results.map(row => row.id)).toEqual(["SL-108"]);
    expect(results[0].excerpt).toContain("سوق الشرق وبوابة التل");
    expect(searchable("وبوابة التل")).toBe("hill gate");
    expect(searchSources(library, { query: "سوق", language: "ar" }).results[0].id).toBe("SL-108");
    expect(searchSources(library, { query: "سوق الشرق", language: "en" }).total).toBe(3);
    expect(searchSources(library, { query: "East Market missingwords" }).results.map(row => row.unmatchedTerms))
      .toEqual(Array(4).fill(["missingwords"]));
  });
});

describe("evidence operations", () => {
  it("reproduces all fixture references without changing text or timestamps", () => {
    for (const source of library) {
      const result = readSource(library, source.id);
      expect(result).toMatchObject({ id: source.id, publisher: source.publisher, date: source.date,
        language: source.language, title: source.title, topic: source.topic, kind: source.kind });
      if (source.kind === "Video transcript") {
        const rows = source.segments.map(({ at, speaker, text }) => ({ timestamp: at, speaker, text }));
        expect(readTranscript(library, source.id).passages).toEqual(rows);
        for (const row of rows) {
          const located = segmentAt(library, { sourceId: source.id, timestamp: row.timestamp, context: 2 });
          expect(located.segment).toEqual(row);
          expect(located.before.length).toBeLessThanOrEqual(2);
          expect(located.after.length).toBeLessThanOrEqual(2);
        }
      } else {
        expect(result.passages).toEqual(source.paragraphs.map((text, i) => ({ text, paragraph: i + 1 })));
      }
    }
  });

  it("returns scope-ordered conflicting evidence without deciding which account is correct", () => {
    const comparison = compare(library, ["SL-105", "SL-108", "SL-102"]);
    expect(comparison.languages).toEqual(["en", "ar"]);
    expect(comparison.sameTopic).toBe(true);
    expect(comparison.sources[0].passages[0].text).toContain("All eight");
    expect(comparison.sources[1].passages[0].text).toContain("ست محطات");
    expect(comparison.sources[2].passages[1]).toMatchObject({ timestamp: "00:12", text: expect.stringContaining("six open") });
  });

  it("orders publications before applying the limit and never substitutes event dates", () => {
    const result = timeline(library, { query: "East Market", limit: 2 });
    expect(result).toMatchObject({ basis: "publication_date", total: 4, truncated: true });
    expect(result.entries.map(row => row.id)).toEqual(["SL-108", "SL-105"]);
    expect(result.entries.map(row => row.date)).toEqual(["2026-06-15", "2026-06-18"]);
    expect(timeline(library, { query: "missing subject" }).entries).toEqual([]);
    const partial = timeline(library, { query: "water use tariff" });
    expect(partial.entries).toMatchObject([{ id: "SL-110", unmatchedTerms: ["use"] }, { id: "SL-104", unmatchedTerms: ["use"] }]);
    expect(timelineOutput.safeParse(partial).success).toBe(true);
    const unnamed = partial.entries.map(row => ({ ...row, unmatchedTerms: undefined }));
    expect(timelineOutput.safeParse({ ...partial, entries: unnamed }).success).toBe(false);
  });

  it("counts only records in scope with references to every contributor", () => {
    const ids = ["SL-102", "SL-108"];
    const rows = restrictSources(library, scopeValue("selected", ids))!;
    expect(statistics(rows)).toMatchObject({ total: 2, byLanguage: { en: 1, ar: 1 },
      byKind: { Article: 1, "Video transcript": 1, Document: 0 }, byTopic: { "Coastal rail": 2 } });
    expect(statistics(rows).sources.map(row => row.id)).toEqual(ids);
    expect(statistics([])).toMatchObject({ total: 0, sources: [] });
  });
});
