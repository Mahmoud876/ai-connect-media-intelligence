import { describe, expect, it } from "vitest";
import { library } from "../src/lib/library";
import { collectionSchema } from "../src/lib/source";
import { searchOutput, searchSources } from "../src/lib/search";

describe("synthetic collection", () => {
  it("covers both languages and three topics with stable, unique IDs", () => {
    expect(library.filter(row => row.kind === "Article")).toHaveLength(10);
    expect(library.filter(row => row.kind === "Video transcript")).toHaveLength(5);
    expect(library.filter(row => row.kind === "Document")).toHaveLength(1);
    expect(new Set(library.map(row => row.topic)).size).toBe(3);
    expect(new Set(library.map(row => row.language))).toEqual(new Set(["ar", "en"]));
    expect(library.map(row => row.date)).toEqual(library.map(row => row.date).sort().reverse());
    expect(collectionSchema.safeParse([...library, library[0]]).success).toBe(false);
  });

  it("rejects non-increasing timestamps", () => {
    const video = library.find(row => row.kind === "Video transcript")!;
    expect(collectionSchema.safeParse([{ ...video, segments: [...video.segments].reverse() }]).success).toBe(false);
  });

  it("preserves conflicting accounts as distinct reports", () => {
    const { results } = searchSources(library, { query: "EAST MARKET" });
    expect(results.map(row => row.id)).toEqual(["SL-101", "SL-102", "SL-105", "SL-108"]);
    expect(results[1]).toMatchObject({ timestamp: "00:12", excerpt: expect.stringContaining("six open") });
    expect(results[2].excerpt).toContain("All eight");
  });

  it("ignores Arabic vocalization without changing the excerpt", () => {
    const { results } = searchSources(library, { query: "المِيَاه", language: "ar" });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every(row => row.language === "ar" && row.excerpt.includes("المياه"))).toBe(true);
  });

  it("returns a bounded slice, no invented fallback, and rejects invalid output", () => {
    const found = searchSources(library, { query: "SL-", limit: 2 });
    expect(found.total).toBe(16);
    expect(found.results).toHaveLength(2);
    expect(searchSources(library, { query: "unknown subject" }).results).toEqual([]);
    expect(searchOutput.safeParse({ ...found, synthetic: false }).success).toBe(false);
    expect(searchOutput.safeParse({ ...found, results: [{ ...found.results[0], timestamp: "00:99" }] }).success).toBe(false);
  });
});
