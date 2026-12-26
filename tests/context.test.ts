import { describe, expect, it } from "vitest";
import { McpToolSource } from "@tensorpass/aiconnect";
import { POST } from "../src/app/api/mcp/route";
import { library } from "../src/lib/library";
import { suggestions } from "../src/lib/policy";
import { searchOutput, searchSources } from "../src/lib/search";

const find = (query: string) => searchSources(library, { query }).results;

describe("contextual retrieval", () => {
  it("keeps the measured change alongside the Arabic question", () => {
    const [water] = find("استهلاك المياه");
    expect(water.id).toBe("SL-106");
    expect(water.passages.slice(0, 2)).toMatchObject([
      { timestamp: "00:00", text: expect.stringContaining("اثني عشر") },
      { timestamp: "00:08", text: expect.stringContaining("ثلاثة في المئة"), speaker: "سليم عادل" },
    ]);
  });

  it("finds competing noon output accounts without matching afternoon", () => {
    const matches = find("noon output");
    expect(matches.map(row => row.id)).toEqual(["SL-109", "SL-114"]);
    expect(matches[0].passages[1]).toMatchObject({ timestamp: "00:13", text: expect.stringContaining("90 megawatts") });
    expect(matches[1].passages[0]).toMatchObject({ paragraph: 1, text: expect.stringContaining("120 megawatts") });
    expect(find("noon unknown")).toEqual([]);
  });

  it("preserves every SL-102 segment and timestamp in order for an ID lookup", () => {
    const [rail] = find("sl-102");
    const source = library.find(row => row.id === rail.id);
    if (source?.kind !== "Video transcript") throw new Error("Missing transcript");
    expect(rail.truncated).toBe(false);
    expect(rail.passages).toEqual(source.segments.map(({ text, at, speaker }) => ({ text, timestamp: at, speaker })));
  });

  it("separates delivered electricity from installed capacity in SL-103", () => {
    expect(find("SL-103")[0].passages.slice(0, 2)).toMatchObject([
      { paragraph: 1, text: expect.stringContaining("سلّمت ٩٠ ميغاواط عند الظهر") },
      { paragraph: 2, text: expect.stringContaining("القدرة المركبة تبلغ ١٢٠ ميغاواط") },
    ]);
  });

  it("keeps distant matches with adjacent context, bounded and without overlap", () => {
    const source = library.find(row => row.kind !== "Video transcript")!;
    const paragraphs = ["hit", "reply", "detail", "gap", "gap", "before", "hit", "after"];
    const result = searchSources([{ ...source, paragraphs }], { query: "hit" });
    const [row] = result.results;
    expect(row.truncated).toBe(true);
    expect(row.passages.map(p => "paragraph" in p && p.paragraph)).toEqual([1, 2, 6, 7, 8]);
    const valid = (passages: unknown[]) => searchOutput.safeParse({ ...result, results: [{ ...row, passages }] }).success;
    expect(valid([])).toBe(false);
    expect(valid([...row.passages, row.passages[0]])).toBe(false);
    expect(valid([{ text: "x", timestamp: "01:60", speaker: "A" }])).toBe(false);
    expect(valid([{ text: "hit", timestamp: "01:10", speaker: "A" }])).toBe(false);
    expect(valid([{ text: "unrelated", paragraph: 1 }])).toBe(false);
    expect(valid([{ text: "x", paragraph: 1, extra: true }])).toBe(false);
    expect(valid([{ text: "a".repeat(1001), paragraph: 1 }])).toBe(false);
  });

  it("retrieves evidence for every panel suggestion verbatim through TensorPass", async () => {
    const tools = new McpToolSource("http://localhost/api/mcp", "suggestions", {
      fetch: (url, init) => POST(new Request(url, init)), announce: false,
    });
    await tools.listTools();
    const evidence = [];
    for (const query of suggestions) {
      const raw = await tools.callTool("search_sources", { query });
      if (typeof raw !== "string") throw new Error("Expected search JSON");
      const { results } = searchOutput.parse(JSON.parse(raw));
      evidence.push(results.flatMap(row => row.passages.map(p => p.text)).join(" "));
    }
    expect(evidence).toEqual([
      expect.stringMatching(/six open.*All eight/s),
      expect.stringMatching(/90 megawatts.*120 megawatts/s),
      expect.stringContaining("ثلاثة في المئة"),
    ]);
  });
});
