import { describe, expect, it } from "vitest";
import { validateQuestion } from "@tensorpass/aiconnect/guards";
import type { ChatTurn } from "@tensorpass/aiconnect-react";
import { analysisInstructions, analysisPrompt, checkAnalysis, parseAnalysis, readOutcome as outcomeOf, retrievedPassages } from "../src/lib/analysis";
import { checkReference, reasons } from "../src/lib/citations";
import { byPublication } from "../src/lib/evidence";
import { library } from "../src/lib/library";
import { guards } from "../src/lib/policy";
import { createReport, defaultTitle, fileName, reportDetails, reportSchema, toMarkdown } from "../src/lib/report";
import { labels } from "../src/lib/report-labels";
import { compare } from "../src/lib/research";
import { scopedTools } from "../src/lib/scoped-tools";
import { scopeValue } from "../src/lib/scope";
import { POST } from "../src/app/api/mcp/route";
import { arabic, english, rail, railIds, railReferences as all, unsupported } from "./fixtures/analysis";

const analyse = (value: unknown) => parseAnalysis(JSON.stringify(value))!;
const check = (value: unknown, retrieved = all, rows = rail) => checkAnalysis(analyse(value), rows, retrieved);

it("flags a bracket that holds only an ID, and takes a plain ID in a sentence for a name", () => {
  const evidence = [{ ref: "[SL-105 §1]" }];
  const { summary } = check({ ...english, summary: [{ text: "As SL-105 says.", evidence }, { text: "As it says [SL-105].", evidence }] });
  expect(summary.map(row => row.status)).toEqual(["matched", "review"]);
});
const base = { summary: [{ text: "Scripted.", evidence: [] }], findings: [], claims: [], agreements: [], conflicts: [], gaps: [] };
// A stored report, whether or not today's app would still create it.
const make = (value: unknown, language: "en" | "ar" = "en", retrieved = all) => reportSchema.parse({
  id: "report-1", title: defaultTitle(rail, language), createdAt: "2026-12-26T12:00:00.000Z", language, analysis: analyse(value),
  provider: { name: "Scripted" }, sources: rail, retrieved,
});

async function compareCall(ids: string[], scope = ids): Promise<ChatTurn["tools"]> {
  const tools = scopedTools(scopeValue("selected", scope), (url, init) => POST(new Request(url, init)), "http://localhost");
  await tools.listTools();
  const result = await tools.callTool("compare_sources", { sourceIds: ids });
  return [{ call: { id: "a", name: "compare_sources", arguments: { sourceIds: ids } }, result: String(result) }];
}

describe("publication chronology", () => {
  it("sorts by date then ID, whatever order the sources arrive in", () => {
    const tied = [{ ...library[0], id: "SL-902" }, { ...library[0], id: "SL-901" }, ...library].sort(byPublication);
    expect(tied.map(row => row.date)).toEqual(tied.map(row => row.date).toSorted());
    expect(tied.slice(-3).map(row => row.id)).toEqual(["SL-101", "SL-901", "SL-902"]);
    for (const rows of [rail, rail.toReversed()]) {
      expect(reportDetails({ ...make(english), sources: rows }).timeline.map(row => row.id)).toEqual(["SL-108", "SL-105", "SL-102"]);
    }
  });

  it("gives the model a computed order next to the evidence", () => {
    expect(compare(library, railIds).sources.map(row => row.id)).toEqual(railIds);
    expect(compare(library, railIds).publicationOrder).toEqual([
      { id: "SL-108", date: "2026-06-15" }, { id: "SL-105", date: "2026-06-18" }, { id: "SL-102", date: "2026-06-21" },
    ]);
  });
});

describe("reading a generated analysis", () => {
  it("accepts JSON alone, fenced or after a tool-step remark", () => {
    const json = JSON.stringify(english);
    for (const answer of [json, "```json\n" + json + "\n```", "I will compare them.\n\n" + json]) {
      expect(parseAnalysis(answer)?.findings).toHaveLength(2);
    }
  });

  it("never salvages a cut-off, empty or malformed answer", () => {
    const json = JSON.stringify(english);
    for (const answer of ["", "No JSON here.", json.slice(0, -20), "{}", JSON.stringify({ ...english, summary: [] }),
      JSON.stringify({ ...english, conflicts: [{ topic: "One side", positions: [{ text: "Only one." }] }] }), json + "x".repeat(32001)]) {
      expect(parseAnalysis(answer), answer.slice(0, 40)).toBeNull();
    }
  });

  it("reports stopped, failed, withheld and interrupted runs without an analysis", async () => {
    const readOutcome = (turn: ChatTurn | undefined, error: string | null) => outcomeOf(turn, error, rail, "en");
    const turn = { question: "", answer: JSON.stringify(english), tools: await compareCall(railIds) };
    expect(readOutcome(turn, null)).toMatchObject({ status: "ready", missing: [] });
    expect(readOutcome({ ...turn, stopped: true }, null)).toEqual({ status: "stopped" });
    expect(readOutcome({ ...turn, failed: true }, "No credit left.")).toEqual({ status: "failed", message: "No credit left." });
    // A failure after tools ran leaves the turn unmarked, with only the error to show for it.
    expect(readOutcome(turn, "Provider unreachable.")).toEqual({ status: "failed", message: "Provider unreachable." });
    expect(readOutcome({ ...turn, blocked: "answer" }, null)).toEqual({ status: "withheld" });
    expect(readOutcome({ ...turn, answer: "{" }, null)).toEqual({ status: "invalid" });
    expect(readOutcome(undefined, null)).toEqual({ status: "stopped" });
  });

  it("sends a request the SDK guard accepts, naming only the chosen sources and language", () => {
    const ids = library.slice(0, 6).map(row => row.id);
    for (const language of ["en", "ar"] as const) {
      const prompt = analysisPrompt(ids, language);
      expect(validateQuestion(prompt, guards)).toEqual({ ok: true });
      expect(prompt.match(/SL-\d{3}/g)).toEqual(ids);
    }
    expect(analysisPrompt(ids, "ar")).toMatch(/بالعربية/);
    expect(analysisInstructions).toMatch(/never state which report came first/i);
  });
});

describe("complete and incomplete analyses", () => {
  const outcome = (value: unknown, tools: ChatTurn["tools"], language: "en" | "ar" = "en") =>
    outcomeOf({ question: "", answer: JSON.stringify(value), tools }, null, rail, language);
  const cite = (...refs: string[]) => [{ text: "Scripted.", evidence: refs.map(ref => ({ ref })) }];
  const [byDate, others] = [["SL-108", "SL-105", "SL-102"], ["SL-108", "SL-105"]];

  it("keeps the answer from the review but never calls it complete", () => {
    const result = outcome(unsupported, []);
    expect(result).toEqual({ status: "incomplete", analysis: analyse(unsupported), retrieved: [],
      missing: [{ code: "unread", ids: byDate }, { code: "uncompared" }] });
    const details = reportDetails(make(unsupported, "en", []));
    expect(details.summary[0].status).toBe("unsupported");
  });

  it.each([
    ["no tool call", async () => []],
    ["a refused call", () => compareCall(["SL-101", "SL-102"], railIds)],
    ["an unfinished call", async () => [{ ...(await compareCall(railIds))[0], result: null }]],
    ["statistics only", async () => [{ call: { id: "a", name: "get_statistics", arguments: {} }, result: "{}" }]],
  ] as [string, () => Promise<ChatTurn["tools"]>][])("finds a full answer incomplete after %s", async (_, tools) => {
    const result = outcome(english, await tools());
    expect(result).toMatchObject({ status: "incomplete", retrieved: [], analysis: { conflicts: [{ positions: [{}, {}] }] },
      missing: [{ code: "unread", ids: byDate }, { code: "uncompared" }] });
  });

  it("names a selected source that was never read and keeps the conflict found in the others", async () => {
    expect(outcome(english, await compareCall(others))).toMatchObject({
      status: "incomplete", missing: [{ code: "unread", ids: ["SL-102"] }], analysis: { conflicts: [{ topic: "How many stations opened" }] },
    });
  });

  it("wants more than a summary and a citation from every source", async () => {
    const tools = await compareCall(railIds);
    const missing = (value: unknown) => {
      const result = outcome(value, tools);
      return "missing" in result ? result.missing : result.status;
    };
    expect(missing(unsupported)).toEqual([{ code: "uncited", ids: byDate }, { code: "uncompared" }]);
    expect(missing({ summary: cite("SL-108 §1", "SL-105 §1", "SL-102 00:12 | Nadia Saleh") })).toEqual([{ code: "uncompared" }]);
    expect(missing({ ...english, claims: [], agreements: [], conflicts: [] })).toEqual([{ code: "uncompared" }]);
    expect(missing({ ...base, claims: [{ source: "SL-108", statements: cite("SL-108 §1") }, { source: "SL-105", statements: cite("SL-105 §1") }] }))
      .toEqual([{ code: "uncited", ids: ["SL-102"] }]);
    // An invented reference or an altered quotation is no evidence from the source.
    expect(missing({ ...base, agreements: cite("SL-108 §9", "SL-105 §1", "SL-102 00:12 | Omar Aziz") }))
      .toEqual([{ code: "uncited", ids: ["SL-108", "SL-102"] }, { code: "uncompared" }]);
    // Unsupported statements stay in a complete analysis, with their label.
    expect(missing(english)).toEqual([]);
    expect(missing({ ...base, conflicts: [{ topic: "Stations", positions: [...cite("SL-108 §1", "SL-102 00:12 | Nadia Saleh"), ...cite("SL-105 §1")] }] })).toEqual([]);
  });

  it("does not hold the 64-reference limit against the last source", async () => {
    const filler = Array.from({ length: 6 }, (_, i) => ({ text: "Item", evidence: Array.from({ length: 12 }, (_, j) => ({ ref: "SL-108 §" + (i * 12 + j + 1) })) }));
    const result = outcome({ ...english, summary: filler }, await compareCall(railIds));
    expect(result).toMatchObject({ status: "ready" });
  });

  it("treats an answer in the wrong language as incomplete", async () => {
    const tools = await compareCall(railIds);
    expect(outcome(english, tools, "ar")).toMatchObject({ status: "incomplete", missing: [{ code: "wrongLanguage" }] });
    expect(outcome(arabic, tools, "ar")).toMatchObject({ status: "ready" });
  });

  it("refuses to create a report from it, and marks one stored by an earlier version", () => {
    const input = { ...make(unsupported, "en", []), title: undefined };
    expect(() => createReport(input)).toThrow(/incomplete/i);
    for (const language of ["en", "ar"] as const) {
      const text = toMarkdown(make(unsupported, language, []));
      expect(text).toContain(labels[language].incomplete);
      expect(text).toContain(labels[language].missing.unread + " SL-108, SL-105, SL-102");
    }
    expect(toMarkdown(make(english))).not.toContain(labels.en.incomplete);
  });

  it("tells the model what a complete answer needs", () => {
    expect(analysisInstructions).toMatch(/cite every source at least once/i);
  });
});

describe("evidence checks on an analysis", () => {
  it("labels matched, unsupported and unlocated statements differently", () => {
    const result = check(english);
    expect(result.findings.map(row => row.status)).toEqual(["matched", "unsupported"]);
    expect(result.gaps.map(row => row.status)).toEqual(["matched", "unlocated"]);
    expect(result.conflicts[0].positions.map(row => row.status)).toEqual(["matched", "matched"]);
    expect(result.counts).toEqual({ matched: 9, review: 0, unsupported: 1, unlocated: 1 });
    expect(result.limited).toBe(false);
  });

  it("flags fabricated, altered, misattributed and unretrieved references and keeps them", () => {
    const result = check({ ...base, findings: [
      { text: "A", evidence: [{ ref: "[SL-999 §1]" }] },
      { text: "B", evidence: [{ ref: "[SL-105 §1]", quote: "All nine stations" }] },
      { text: "C", evidence: [{ ref: "[SL-102 00:12 | Omar Aziz]" }] },
      { text: "D", evidence: [{ ref: "[SL-105 §1]" }, { ref: "[SL-105 §9]" }] },
      { text: "E", evidence: [{ ref: "[SL-101 §1]" }] },
    ] });
    expect(result.findings.map(row => row.status)).toEqual(["unsupported", "unsupported", "unsupported", "review", "unsupported"]);
    expect(result.findings.flatMap(row => row.references).filter(row => row.state === "invalid")).toHaveLength(5);
    const unread = check({ ...base, findings: [{ text: "F", evidence: [{ ref: "[SL-105 §1]" }] }] }, []);
    expect(unread.findings[0]).toMatchObject({ status: "review", references: [{ state: "unretrieved" }] });
  });

  it("flags an agreement resting on one source and a claim resting on another source", () => {
    const one = check({ ...base,
      agreements: [{ text: "All sources agree.", evidence: [{ ref: "[SL-105 §1]" }, { ref: "[SL-105 §2]" }] }],
      claims: [{ source: "SL-105", statements: [{ text: "Six opened.", evidence: [{ ref: "[SL-108 §1]" }] }] }],
    });
    expect(one.agreements[0]).toMatchObject({ status: "review", notes: [{ code: "oneSource" }] });
    expect(one.claims.find(row => row.id === "SL-105")!.statements[0]).toMatchObject({ status: "review", notes: [{ code: "otherSource" }] });
  });

  it("checks quotations and references written inside the text", () => {
    const result = check({ ...base, findings: [
      { text: "The chief said “nine stations” opened.", evidence: [{ ref: "[SL-105 §1]" }] },
      { text: "The chief said “All eight stations” opened.", evidence: [{ ref: "[SL-105 §1]" }] },
      { text: "Inspectors agreed [SL-999 §2].", evidence: [{ ref: "[SL-105 §1]" }] },
      { text: "SL-105 says so.", evidence: [{ ref: "[SL-105 §1]" }] },
    ] });
    expect(result.findings.map(row => row.status)).toEqual(["review", "matched", "review", "matched"]);
    expect(result.findings[0].notes).toEqual([{ code: "quote", value: "nine stations" }]);
  });

  it("names claims about sources outside the comparison instead of dropping them silently", () => {
    const result = check({ ...base, claims: [{ source: "SL-101", statements: [{ text: "X", evidence: [] }] }] });
    expect(result.claims.map(row => row.id)).toEqual(["SL-108", "SL-105", "SL-102"]);
    expect(result.outside).toEqual(["SL-101"]);
  });

  it("stops at 64 distinct references and says so", () => {
    const many = Array.from({ length: 70 }, (_, i) => ({ text: "Item " + i, evidence: [{ ref: "[SL-105 §" + (i + 1) + "]" }] }));
    const groups = { ...base, findings: many.slice(0, 20), agreements: many.slice(20, 40), gaps: many.slice(40, 60),
      summary: many.slice(60) };
    const result = check(groups);
    const states = [result.summary, result.findings, result.agreements, result.gaps].flat().flatMap(row => row.references);
    expect(states.filter(row => row.state === "unchecked")).toHaveLength(6);
    expect(result.limited).toBe(true);
    expect(toMarkdown(make(groups))).toContain(labels.en.limited);
    const repeated = Array.from({ length: 20 }, () => ({ text: "Same", evidence: [{ ref: "[SL-105 §1]" }] }));
    expect(check({ ...base, findings: repeated, agreements: repeated, gaps: repeated, summary: repeated }).limited).toBe(false);
  });

  it("notices text in the wrong language", () => {
    expect(reportDetails(make(english)).missing).toEqual([]);
    expect(reportDetails(make(arabic, "ar")).missing).toEqual([]);
    expect(reportDetails(make(english, "ar")).missing).toEqual([{ code: "wrongLanguage" }]);
    expect(reportDetails(make(arabic)).missing).toEqual([{ code: "wrongLanguage" }]);
  });
});

describe("comparison scope", () => {
  it("records only passages the scoped tool returned", async () => {
    expect(retrievedPassages(await compareCall(railIds), rail).toSorted()).toEqual(all.toSorted());
    expect(retrievedPassages(await compareCall(["SL-101", "SL-102"], railIds), rail)).toEqual([]);
    expect(retrievedPassages(await compareCall(["SL-101", "SL-102"]), rail).every(ref => ref.startsWith("[SL-102"))).toBe(true);
    expect(retrievedPassages([], rail)).toEqual([]);
  });

  it("rejects a real passage from outside the comparison", () => {
    const outside = check({ ...base, findings: [{ text: "X", evidence: [{ ref: "[SL-101 §1]" }] }] }, [...all, "[SL-101 §1]"]);
    expect(outside.findings[0]).toMatchObject({ status: "unsupported", references: [{ state: "invalid" }] });
  });
});

describe("saved reports", () => {
  it("round-trips a report and keeps its checks independent of later data", () => {
    const report = make(english);
    const restored = reportSchema.parse(JSON.parse(JSON.stringify(report)));
    expect(restored).toEqual(report);
    expect(reportDetails(restored)).toEqual(reportDetails(report));
    const changed = library.map(row => row.id === "SL-105" ? { ...row, title: "Edited" } : row);
    expect(reportDetails(restored, changed)).toMatchObject({ changed: ["SL-105"] });
    expect(reportDetails(restored, library).changed).toEqual([]);
    expect(toMarkdown(restored)).not.toContain("Edited");
  });

  it("copies its sources, so later mutation of the caller's data cannot reach it", () => {
    const rows = structuredClone(rail);
    const report = createReport({ id: "r", createdAt: "2026-12-26T12:00:00.000Z", language: "en", analysis: analyse(english),
      provider: { name: "Scripted" }, sources: rows, retrieved: all });
    rows[0].title = "Mutated";
    expect(report.sources.some(row => row.title === "Mutated")).toBe(false);
  });

  it("rejects reports with fewer than two sources, repeated IDs or a blank title", () => {
    const report = make(english);
    for (const broken of [{ sources: rail.slice(0, 1) }, { sources: [rail[0], rail[0]] }, { title: "  " }, { id: "" }]) {
      expect(reportSchema.safeParse({ ...report, ...broken }).success).toBe(false);
    }
  });
});

describe("Markdown export", () => {
  it.each([["en", english], ["ar", arabic]] as const)("writes every section and a checkable reference in %s", (language, value) => {
    const report = make(value, language);
    const text = toMarkdown(report);
    const t = labels[language];
    for (const heading of [t.summary, t.findings, t.comparison, t.conflicts, t.timeline, t.evidence, t.gaps, t.appendix]) {
      expect(text).toContain("## " + heading + "\n");
    }
    const refs = text.match(/\[SL-[^\]]+\]/g)!;
    expect(refs.length).toBeGreaterThan(5);
    for (const ref of refs) expect(checkReference(ref, rail), ref).toMatchObject({ valid: true });
    for (const row of reportDetails(report).evidence) expect(text).toContain(row.reference);
    expect(text).toContain("ست محطات فقط");
    expect(text).toContain(t.notProof);
    expect(text).toContain(t.synthetic);
    // Without spaces the count stays on one line and keeps its order in right-to-left text.
    expect(text).toMatch(new RegExp(t.passagesCited + ": \\d/\\d\n"));
    expect(text.startsWith(language === "ar" ? '<div dir="rtl" lang="ar">\n\n# ' : "# ")).toBe(true);
  });

  it("keeps warnings, rejected references and conflicting accounts", () => {
    const text = toMarkdown(make({ ...english, findings: [
      { text: "Invented.", evidence: [{ ref: "[SL-999 §1]" }] },
      { text: "No source.", evidence: [] },
    ] }));
    expect(text).toContain("SL-999 §1");
    expect(text).toContain(reasons.scope);
    expect(text.split("### " + labels.en.rejected)[1]).toContain("SL-999 §1");
    expect(text).toContain(labels.en.status.unsupported);
    expect(text).toContain("Six stations opened.");
    expect(text).toContain("All eight opened.");
  });

  it("neutralises Markdown and HTML in generated text, titles and rejected references", () => {
    const text = toMarkdown({ ...make({ ...base, findings: [{
      text: 'x <script>alert(1)</script> ![a](http://evil.example/p.png) [b](http://evil.example)\n# Heading | `c`',
      evidence: [{ ref: "[SL-1](http://evil.example)" }],
    }] }), title: "# <img src=x>" });
    expect(text).not.toMatch(/<script|<img|!\[a\]\(|[^\\]\]\(http/);
    expect(text).not.toMatch(/^# Heading/m);
  });

  it("names files after the title in either script", () => {
    expect(fileName({ ...make(english), title: 'Rail: a/b\\c? "x"' })).toBe("rail-a-b-c-x-2026-12-26.md");
    expect(fileName({ ...make(arabic, "ar"), title: "القطار الساحلي" })).toBe("القطار-الساحلي-2026-12-26.md");
    expect(fileName({ ...make(english), title: "???" })).toBe("report-2026-12-26.md");
  });
});

it("titles reports by shared topic and translates every rejection reason", () => {
  expect(defaultTitle(rail, "en")).toBe("Coastal rail: 3 sources compared");
  expect(defaultTitle(rail, "ar")).toContain("القطار الساحلي");
  expect(defaultTitle([rail[0], library.find(row => row.topic === "Water supply")!], "en")).toBe("2 sources compared");
  for (const reason of Object.values(reasons)) {
    expect(labels.en.reasons[reason]).toBe(reason);
    expect(labels.ar.reasons[reason]).toMatch(/\p{Script=Arabic}/u);
  }
});
