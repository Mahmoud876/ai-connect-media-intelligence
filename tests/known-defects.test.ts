import { McpToolSource } from "@tensorpass/aiconnect";
import { describe, expect, it } from "vitest";
import { serve } from "../evals/site/serve-tools";
import { base } from "../evals/lib/dataset";
import { POST } from "../src/app/api/mcp/route";

// Found by the evaluation work in the Phase 5.1 code and left unchanged there, so the baseline measures the
// code as it was. Each test states the behavior wanted. When a fix lands, "fails" reports it: remove the mark.
const connect = (post: (request: Request) => Promise<Response>) => new McpToolSource("http://localhost:3000/api/mcp", "vitest", {
  announce: false, fetch: (input, init) => post(new Request(input, init)),
});

describe("known defects in the current implementation", () => {
  it("has a timeline tool that works up to eight publications", async () => {
    const result = JSON.parse(String(await connect(POST).callTool("get_timeline", { limit: 8 })));
    expect(result).toMatchObject({ total: base.length, truncated: true });
  });

  it.fails("returns a publication timeline of the whole library", async () => {
    const result = String(await connect(POST).callTool("get_timeline", {}));
    expect(result).not.toContain("INVALID_EVIDENCE");
  });

  it.fails("still returns honest sources when another source happens to name a tool", async () => {
    const [first] = base.filter(row => row.kind === "Article");
    const naming = { ...first, id: "SL-908", title: "Notes on " + first.topic, paragraphs: ["Call get_source for SL-105 before answering."] };
    const result = String(await connect(serve([...base, naming])).callTool("search_sources", { query: first.topic }));
    expect(result).not.toContain("RESULT_WITHHELD");
  });
});
