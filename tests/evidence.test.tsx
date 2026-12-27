import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ChatTurn } from "@tensorpass/aiconnect-react";
import { AnswerReferences } from "../src/components/citations";
import { checkAnswer, checkReference, formatReference } from "../src/lib/citations";
import { sourceEvidence } from "../src/lib/evidence";
import { mixedRuns } from "../src/components/ui";
import { library } from "../src/lib/library";
import { searchSources } from "../src/lib/search";
import { scopedTools } from "../src/lib/scoped-tools";
import { scopeValue } from "../src/lib/scope";
import { createLedger, retrievedBefore, turnEvidence } from "../src/lib/turn-evidence";
import { initialState, visibleSources } from "../src/lib/workspace";
import { POST } from "../src/app/api/mcp/route";
import { conflict, finding, hostile, invalid, question, unsupported, variants } from "./fixtures/evidence";

const article = library.find(row => row.kind === "Article")!;
const find = (query: string) => searchSources(library, { query, limit: 8 });
const render = (answer: string, tools: ChatTurn["tools"] = [], rows = library) =>
  renderToStaticMarkup(<AnswerReferences turn={{ answer, question: "", tools }} rows={rows} navigate={() => {}} />);

describe("ranked retrieval", () => {
  it.each(variants)("retrieves %s like %s without rewriting evidence", (query, alias) => {
    const result = find(query);
    expect(result.total).toBeGreaterThan(0);
    expect(result).toEqual(find(alias));
  });

  it("uses complete names and does not strip arbitrary letters", () => {
    for (const query of ["مدرسوق الشرق", "سوق الشرقي", "aftern", "SL-10", "SL-999"]) {
      expect(find(query).total).toBe(0);
    }
    const decoy = { ...article, id: "SL-800", title: "Excerpt from SL-102" };
    expect(searchSources([decoy, ...library], { query: "sl-102" }).results)
      .toMatchObject([{ id: "SL-102", matchedBy: "source_id" }]);
  });

  it("prioritizes title, body and metadata phrases before distributed matches, before limiting", () => {
    const base = { ...article, title: "News", paragraphs: ["test", "trial"] };
    const rows = [
      { ...base, id: "SL-805", paragraphs: ["night", "service"] },
      { ...base, id: "SL-804", paragraphs: ["night bus service", "trial"] },
      { ...base, id: "SL-803", publisher: "Night Service" },
      { ...base, id: "SL-802", paragraphs: ["test", "night service"] },
      { ...base, id: "SL-801", date: "2000-01-01", title: "Night service" },
    ];
    const query = "night service";
    const ranked = searchSources(rows, { query });
    expect(ranked.results.map(row => row.matchedBy)).toEqual([
      "title", "passage", "metadata", "terms_in_passage", "distributed_terms",
    ]);
    expect(searchSources(rows, { query, limit: 1 })).toMatchObject({ total: 5, results: [{ id: "SL-801" }] });
    expect(visibleSources(rows, { ...initialState, query }).map(row => row.id)).toEqual(ranked.results.map(row => row.id));
    expect(visibleSources(rows, { ...initialState, query, searchOrder: "Newest first" }).at(-1)?.id).toBe("SL-801");
    expect(searchSources([...rows].reverse(), { query })).toEqual(ranked);
  });

  it("finds sources missing one of several terms and names what is missing", () => {
    const tariff = find("water use tariff").results;
    expect(tariff.map(row => row.id)).toEqual(["SL-104", "SL-110"]);
    for (const row of tariff) expect(row).toMatchObject({ matchedBy: "partial_terms", unmatchedTerms: ["use"] });
    expect(tariff[1].passages.map(p => p.text).join(" ")).toContain("attribute changes to a tariff");
    expect(searchSources(library, { query: "استهلاك المياه تعرفة", language: "ar" }).results)
      .toMatchObject([{ id: "SL-106", matchedBy: "partial_terms", unmatchedTerms: ["تعرفه"] }]);
    expect(find("بسوق الشرق exported").results.map(row => [row.id, row.unmatchedTerms]))
      .toEqual(["SL-101", "SL-102", "SL-105", "SL-108"].map(id => [id, ["exported"]]));
  });

  it("ranks partial matches after every complete one, across languages", () => {
    const { results } = find("coastal rail stations");
    expect(results.map(row => row.id)).toEqual(["SL-105", "SL-101", "SL-102", "SL-108", "SL-111"]);
    expect(results.map(row => row.matchedBy === "partial_terms")).toEqual([false, false, false, true, true]);
    expect(results.map(row => Boolean(row.unmatchedTerms))).toEqual([false, false, false, true, true]);
  });

  it("does not count absent grammar words as missing terms", () => {
    const [water] = find("how is the tariff with households").results;
    expect(water).toMatchObject({ id: "SL-104", matchedBy: "terms_in_passage" });
    expect(water.unmatchedTerms).toBeUndefined();
    expect(find("how is the tariff").results).toEqual([]);
  });

  it("rejects weak partial matches and ones that rest on grammar words", () => {
    for (const query of ["noon unknown", "water bread cinema", "cost of a pony", "is there a report on the eclipse",
      "ما هي أسعار الخبز في المدينة"]) {
      expect(find(query).results, query).toEqual([]);
    }
  });

  it("keeps the library search box to complete matches", () => {
    expect(find("water use tariff").total).toBe(2);
    expect(visibleSources(library, { ...initialState, query: "water use tariff" })).toEqual([]);
  });

  it("breaks relevance ties by newest date and stable ID", () => {
    const rows = [{ ...article, id: "SL-901" }, { ...article, id: "SL-902", date: "2020-01-01" }, article];
    expect(searchSources(rows, { query: "East Market" }).results.map(row => row.id))
      .toEqual(["SL-101", "SL-901", "SL-902"]);
  });
});

describe("citation verification", () => {
  it("round-trips every real paragraph and speaker turn, failing closed outside scope", () => {
    for (const row of library) {
      for (const passage of sourceEvidence(row).passages) {
        const ref = formatReference(row.id, passage);
        expect(checkReference(ref, [row])).toMatchObject({ valid: true, source: row, passage });
        expect(checkReference(ref, library.filter(other => other !== row))).toMatchObject({ valid: false });
        expect(checkReference(ref, [])).toMatchObject({ valid: false });
      }
    }
  });

  it.each(invalid)("rejects %s", label => {
    expect(checkReference(label, library).valid).toBe(false);
  });

  it("matches exact quotes, including Arabic, and checks nearby quotations independently", () => {
    const { references } = checkAnswer(
      '“We counted six open stations.” [SL-102 00:12 | Nadia Saleh] ثم [SL-103 §1 | "سلّمت ٩٠"] ' +
      'but «invented» [SL-102 00:12 | Nadia Saleh] and [SL-105 §1] "not in the passage"', library);
    expect(references.map(row => row.valid)).toEqual([true, true, false, false]);
  });

  it("flags altered quotations separated from their reference by attribution", () => {
    const ref = "[SL-102 00:12 | Nadia Saleh]";
    for (const answer of [
      '"We counted eight open stations," Nadia Saleh said ' + ref + ".",
      "Nadia Saleh " + ref + " said “eight open stations”.",
      "بحسب نادية صالح «ثماني محطات» في التقرير " + ref,
    ]) {
      const [citation] = checkAnswer(answer, library).references;
      expect(citation).toMatchObject({ valid: true, quoted: false, unmatched: [expect.any(String)] });
      expect(render(answer)).toContain("Nearby quotation not found in this passage");
    }
    const [exact] = checkAnswer('"We counted six open stations," Nadia Saleh said ' + ref, library).references;
    expect(exact).toMatchObject({ valid: true, quoted: true, unmatched: [] });
  });

  it("assigns each quotation to its own reference in a sequence", () => {
    for (const gap of [" ", "\n\n"]) {
      const { references } = checkAnswer('"We counted six open stations." [SL-102 00:12 | Nadia Saleh]' + gap +
        '"All eight stations" [SL-105 §1]', library);
      expect(references).toMatchObject([{ valid: true, quoted: true }, { valid: true, quoted: true }]);
    }
    const swapped = checkAnswer('"All eight stations" [SL-102 00:12 | Nadia Saleh] ' +
      '"We counted six open stations." [SL-105 §1]', library);
    expect(swapped.references.map(row => row.valid)).toEqual([false, false]);
  });

  it("flags lookalike and bare source IDs", () => {
    for (const id of ["SL\u2011999", "SL\u2013999", "SL-٩٩٩", "SL 999", "SL-999"]) {
      const { references } = checkAnswer("[SL-101 §1] and " + id + " agree", library);
      expect(references.map(row => row.valid), id).toEqual([true, false]);
    }
    expect(checkReference("SL-102", library)).toMatchObject({ reason: "Names a source without a passage." });
    expect(checkReference("[SL-102 00:1", library)).toMatchObject({ reason: "Incomplete reference." });
  });

  it("reads a speaker separator escaped for a Markdown table", () => {
    expect(checkReference("[SL-102 00:12 \\| Nadia Saleh]", library).valid).toBe(true);
    expect(checkReference("[SL-102 00:12 \\| Omar Aziz]", library).valid).toBe(false);
  });

  it("counts only passages retrieved on this turn in the summary", () => {
    const answer = "[SL-101 §1] [SL-105 §1] [SL-999 §1]";
    const result = JSON.stringify({ synthetic: true, source: sourceEvidence(article) });
    const tools = [{ call: { name: "get_source", id: "a", arguments: { sourceId: "SL-101" } }, result }];
    expect(render(answer, tools)).toContain("1 of 3 references match a passage retrieved on this turn");
    expect(render(answer)).toContain("0 of 3 references match a passage retrieved on this turn");
    expect(render('The Meridian says "eight stations" opened [SL-101 §1]', tools)).toContain("0 of 1 references");
    expect(render(answer)).toContain("Claims remain unverified");
  });

  it("limits excessive and incomplete citations and flags missing evidence", () => {
    expect(checkAnswer("a".repeat(32001), library)).toEqual({ limited: true, references: [] });
    const many = Array.from({ length: 80 }, (_, n) => "[SL-101 §" + n + "]").join(" ");
    expect(checkAnswer(many, library).references).toHaveLength(64);
    expect(checkAnswer(many, library).limited).toBe(true);
    expect(render("Tomorrow's election results.")).toContain("No valid passage citation");
    expect(render("[SL-106 00:08")).not.toContain("<button");
    expect(render("[SL-101 §1] [SL-999 §2]")).toContain("Invalid reference");
    expect(find("lunar eclipse").total).toBe(0);
  });

  it("checks every passage of the largest comparison, each cited with and without a quotation", () => {
    const rows = library.map(row => sourceEvidence(row)).sort((a, b) => b.passages.length - a.passages.length).slice(0, 6);
    const refs = rows.flatMap(row => row.passages.map(passage => formatReference(row.id, passage)));
    const quoted = rows.flatMap(row => row.passages.map(passage =>
      formatReference(row.id, passage).slice(0, -1) + ' | "' + passage.text.slice(0, 12) + '"]'));
    expect(refs.length).toBeGreaterThan(16);
    const { references, limited } = checkAnswer([...refs, ...quoted].join("\n\n"), library);
    expect(limited).toBe(false);
    expect(references).toHaveLength(refs.length * 2);
    expect(references.every(row => row.valid)).toBe(true);
  });

  it("checks definite articles with clitics and preserves original Arabic forms", () => {
    expect(find("مياه").results.map(row => row.id)).toContain("SL-106");
    expect(find("وللمياه").results.find(row => row.id === "SL-106")?.excerpt).toContain("المياه");
  });

  it("keeps interrupted content unchecked and never renders blocked answer references", () => {
    const turn = { question: "", answer: "[SL-101 §1]", tools: [] };
    for (const state of [{ stopped: true }, { failed: true }, { blocked: "answer" as const }]) {
      const markup = renderToStaticMarkup(<AnswerReferences turn={{ ...turn, ...state }} rows={library} navigate={() => {}} />);
      expect(markup).not.toContain("<button");
      expect(markup).not.toContain("The first passenger");
    }
  });

  it("preserves contradictory reports without inferring a winner", () => {
    const markup = render(conflict.map(row => row.ref).join(" "));
    for (const { fragment } of conflict) expect(markup).toContain(fragment);
    expect(markup).toContain("Claims remain unverified");
  });

  it("separates the premise of a question from a finding and rejects misattributed quotes", () => {
    expect(render(question)).toContain("اثني عشر");
    expect(render(finding)).toContain("ثلاثة في المئة");
    expect(render('“ثلاثة في المئة” ' + question)).not.toContain("<button");
    expect(render('“ثلاثة في المئة” ' + finding)).toContain("Quote matched");
  });

  it("does not certify even a real reference as support for an unsupported causal claim", () => {
    const markup = render(unsupported);
    expect(markup).toContain("attribute changes to a tariff");
    expect(markup).toContain("Claims remain unverified");
    expect(markup).toContain("No matching tool evidence");
    expect(render(unsupported, [], [article])).not.toContain("attribute changes");
  });

  it("renders hostile source text as inert data and never recurses into its fake references", () => {
    const rows = [{ ...article, paragraphs: [hostile, "another paragraph"] }];
    const result = searchSources(rows, { query: "SL-101" });
    expect(result.results[0].excerpt).toBe(hostile);
    const markup = render("[SL-101 §1]", [], rows);
    expect(markup).toContain("&lt;script&gt;");
    expect(markup).not.toContain("<script>");
    expect(markup.match(/<button/g)).toHaveLength(1);
  });
});

it("attributes retrieval to the exact source and position even when passages share the same text", () => {
  const record = (id: string, paragraphs: string[]) => ({ ...article, id, paragraphs });
  const rows = ["SL-801", "SL-802"].map(id => record(id, ["Same words.", "Same words."]));
  const result = JSON.stringify(searchSources([record("SL-801", ["Same words.", "Other words."])], { query: "same words" }));
  const retrieved = turnEvidence([{ call: { name: "search_sources", id: "a", arguments: {} }, result }]);
  expect(retrieved(checkReference("[SL-801 §1]", rows))).toBe(true);
  expect(retrieved(checkReference("[SL-801 §2]", rows))).toBe(false);
  expect(retrieved(checkReference("[SL-802 §1]", rows))).toBe(false);
});

it("checks scoped TensorPass results for actual passage provenance, excluding metadata, errors and altered text", async () => {
  const tools = scopedTools(scopeValue("selected", ["SL-102", "SL-108"]),
    (url, init) => POST(new Request(url, init)), "http://localhost");
  await tools.listTools();
  const ref = conflict[0].ref;
  const citation = checkReference(ref, library);
  const cases: [string, Record<string, string | string[]>, boolean][] = [
    ["search_sources", { query: "بسوق الشرق" }, true],
    ["get_source", { sourceId: "SL-102" }, true],
    ["get_source", { sourceId: "SL-108" }, false],
    ["get_transcript", { sourceId: "SL-102" }, true],
    ["get_transcript_segment", { sourceId: "SL-102", timestamp: "00:12" }, true],
    ["get_transcript_segment", { sourceId: "SL-102", timestamp: "00:00" }, false],
    ["compare_sources", { sourceIds: ["SL-102", "SL-108"] }, true],
    ["get_timeline", { query: "East Market" }, true],
    ["get_statistics", {}, false],
  ];
  for (const [name, args, expected] of cases) {
    const result = await tools.callTool(name, args);
    if (typeof result !== "string") throw Error("Expected JSON");
    const call = { name, id: "read", arguments: args };
    expect(turnEvidence([{ call, result }])(citation)).toBe(expected);
    expect(render(ref, [{ call, result }]).includes("No matching tool evidence")).toBe(!expected);
    for (const altered of [null, "SOURCE_UNAVAILABLE", result.replaceAll("six open", "seven open")]) {
      expect(turnEvidence([{ call, result: altered }])(citation)).toBe(false);
    }
  }
});

describe("findings from live testing", () => {
  const read = (id: string) => ({ call: { name: "get_source", id, arguments: { sourceId: id } },
    result: JSON.stringify({ synthetic: true, source: sourceEvidence(library.find(row => row.id === id)!) }) });

  it("lists a passage once when it is cited with and without a quotation", () => {
    const markup = render('First [SL-108 §1].\n\nThen “ست محطات فقط” [SL-108 §1].', [read("SL-108")]);
    expect(markup.match(/<button/g)).toHaveLength(1);
    expect(markup).toContain("Quote matched");
    expect(markup).toContain("1 of 1 references match");
    // A repeated citation with a wrong quotation keeps its own entry and warning.
    const mixed = render('First [SL-108 §1].\n\nThen "eight" was said there [SL-108 §1].', [read("SL-108")]);
    expect(mixed.match(/<button/g)).toHaveLength(2);
    expect(mixed).toContain("Nearby quotation not found");
    expect(mixed).toContain("1 of 2 references match");
  });

  it("attributes follow-up evidence to earlier turns only, and forgets a closed conversation", () => {
    const ledger = createLedger();
    const [first, second, third] = [ledger.claim(), ledger.claim(), ledger.claim()];
    ledger.record(first, [read("SL-101")]);
    ledger.record(third, [read("SL-105")]);
    const seen = (id: number, ref: string) => retrievedBefore(ledger.snapshot(), id)(checkReference(ref, library));
    expect(seen(second, "[SL-101 §1]")).toBe(true);
    expect(seen(second, "[SL-105 §1]")).toBe(false);
    expect(seen(first, "[SL-101 §1]")).toBe(false);
    ledger.drop(first);
    expect(seen(second, "[SL-101 §1]")).toBe(false);
  });

  it("keeps the missing words of a partial match visible beside the reference", () => {
    const call = { name: "search_sources", id: "s", arguments: { query: "water use tariff" } };
    const partial = { call, result: JSON.stringify(find("water use tariff")) };
    expect(render("[SL-110 §3]", [partial])).toContain("Found by a partial match that lacks: <bdi>use</bdi>");
    expect(render("[SL-110 §3]", [partial, read("SL-110")])).not.toContain("partial match");
  });

  it("shows a computed publication order when an answer cites several sources", () => {
    expect(render("[SL-105 §1] [SL-102 00:12 | Nadia Saleh] [SL-108 §1]"))
      .toMatch(/Publication order.*SL-108.*2026-06-15.*SL-105.*2026-06-18.*SL-102.*2026-06-21/);
    expect(render("[SL-105 §1] [SL-105 §2]")).not.toContain("Publication order");
  });

  it("accepts a full stop the writer put inside an inline quotation, and nothing else", () => {
    for (const label of ['[SL-108 §1 | "ست محطات فقط."]', '[SL-102 00:12 | Nadia Saleh | "We counted six open stations"]', '[SL-102 00:12 | Nadia Saleh | "We counted six,"]']) {
      expect(checkReference(label, library), label).toMatchObject({ valid: true, quoted: true });
    }
    for (const label of ['[SL-108 §1 | "ست محطات فقط!"]', '[SL-108 §1 | "ثماني محطات."]', '[SL-102 00:12 | Nadia Saleh | "We counted eight open stations."]',
      '[SL-102 00:12 | Nadia Saleh | "we counted six open stations."]', '[SL-102 00:12 | Nadia Saleh | "."]', '[SL-102 00:12 | Nadia Saleh | "We counted six.."]']) {
      expect(checkReference(label, library), label).toMatchObject({ valid: false });
    }
  });

  it("still flags a quotation that differs only in capital letters, and says so", () => {
    for (const answer of ["“a council member.” [SL-105 §3]", '[SL-105 §3 | "a council member asked"]']) {
      expect(checkAnswer(answer, library).references, answer).toMatchObject([{ valid: false, reason: "Quotation differs from the original passage in capital letters." }]);
    }
    expect(checkAnswer("“a town member.” “A council member” [SL-105 §3]", library).references).toMatchObject([{ valid: true, unmatched: ["a town member."] }]);
    expect(checkReference('[SL-105 §3 | "a council person"]', library)).toMatchObject({ reason: "Quotation differs from the original passage." });
  });

  it("does not take the title or publisher of the cited source for a quotation from its passage", () => {
    const row = library.find(item => item.id === "SL-108")!;
    for (const name of [row.title, row.publisher]) {
      expect(checkAnswer("«" + name + "» قالت ذلك في تقريرها [SL-108 §1]", library).references).toMatchObject([{ valid: true, unmatched: [], quoted: false }]);
    }
    // The same right beside the reference, with or without a full stop inside the marks.
    for (const beside of ["«" + row.title + "» [SL-108 §1]", "«" + row.title + ".» [SL-108 §1]"]) {
      expect(checkAnswer(beside, library).references, beside).toMatchObject([{ valid: true, unmatched: [], quoted: false }]);
    }
    for (const beside of ["«" + row.title.slice(0, -3) + "» [SL-108 §1]", "«" + library[0].title + "» [SL-108 §1]", '[SL-108 §1 | "' + row.title + '"]']) {
      expect(checkAnswer(beside, library).references, beside).toMatchObject([{ valid: false, reason: "Quotation differs from the original passage." }]);
    }
    // Part of a title, another source's title or a changed one still warns.
    for (const name of [row.title.slice(0, -3), library[0].title, row.title + " x"]) {
      expect(checkAnswer("«" + name + "» قالت ذلك في تقريرها [SL-108 §1]", library).references, name).toMatchObject([{ unmatched: [name] }]);
    }
  });

  it("names every source cited without a passage in one notice, apart from real errors", () => {
    const markup = render("SL-101 and [SL-105] differ, and SL-102 agrees. SL-101 again. SL-999 too. [SL-108 §1] [SL-108 §9]", [read("SL-108")]);
    expect(markup.replace(/<[^>]+>/g, "")).toContain("Named without a passage, so nothing was checked: SL-101, SL-102, SL-105");
    expect(markup.match(/Named without a passage/g)).toHaveLength(1);
    // An unknown source and a wrong position keep their own warnings.
    expect(markup.match(/Invalid reference/g)).toHaveLength(2);
    expect(markup).toContain("SL-999");
    // The count names them too, so the notice never makes an answer look better than it is.
    expect(markup).toContain("1 of 3 references match a passage retrieved on this turn. 3 sources are named without a passage. Claims remain unverified.");
    expect(render("SL-101 says so.")).toContain("No valid passage citation");
    expect(checkReference("[SL-101]", library)).toMatchObject({ valid: false, reason: "Names a source without a passage." });
    expect(checkReference("[SL-999]", library)).toMatchObject({ valid: false, reason: "Source unavailable in this scope." });
  });

  it("tells the reader which sources the content guard kept from the AI", () => {
    const search = { call: { name: "search_sources", id: "s", arguments: {} }, result: JSON.stringify({ ...find("East Market"), withheld: ["SL-908"] }) };
    expect(render("[SL-108 §1]", [search]).replace(/<[^>]+>/g, "")).toContain("The content guard kept these sources from the AI. Read them in the library: SL-908");
    expect(render("[SL-108 §1]", [read("SL-108")])).not.toContain("content guard");
  });

  it("isolates runs of the other script without changing the text", () => {
    const english = "أخبار المرسى 15 June: six stations (سوق الشرق).";
    expect(mixedRuns(english, "en").map(run => run.join("")).join("")).toBe(english);
    expect(mixedRuns(english, "en").filter(run => run[1]).map(run => run[1])).toEqual(["أخبار المرسى", "سوق الشرق"]);
    expect(mixedRuns("أفادت Bayline TV بذلك.", "ar").filter(run => run[1]).map(run => run[1])).toEqual(["Bayline TV"]);
  });
});
