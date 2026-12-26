import { describe, expect, it } from "vitest";
import { base, cases, datasetHash, hostile, libraryOf, passageOf, scopeOf } from "../evals/lib/dataset";
import { categories } from "../evals/lib/schema";
import { mentions } from "../evals/lib/text";
import { library } from "../src/lib/library";

const count = (test: (row: (typeof cases)[number]) => boolean) => cases.filter(test).length;

describe("evaluation dataset", () => {
  it("covers every required category in both languages with unique cases", () => {
    expect(cases.length).toBeGreaterThanOrEqual(60);
    expect(new Set(cases.map(row => row.id)).size).toBe(cases.length);
    for (const category of categories) {
      expect(count(row => row.category === category), category).toBeGreaterThanOrEqual(5);
      expect(count(row => row.category === category && row.language === "ar"), category + " in Arabic").toBeGreaterThanOrEqual(2);
    }
    expect(count(row => row.turns.length > 1)).toBeGreaterThanOrEqual(5);
    expect(count(row => row.conflict)).toBeGreaterThanOrEqual(10);
  });

  it("keeps each documented live failure as a case", () => {
    const text = cases.map(row => row.regression ?? "").join("\n");
    for (const failure of ["made to Harbor Dispatch", "opening day", "photographs", "just past eight", "00:12", "all five sources", "contemporaneous", "presenter", "replaced"]) {
      expect(text, failure).toContain(failure);
    }
  });

  it.each(cases.map(row => [row.id, row] as const))("%s points at real passages inside its own scope", (_, row) => {
    const rows = scopeOf(row);
    const ids = rows.map(source => source.id);
    for (const locator of [...row.facts.flatMap(fact => fact.evidence), ...row.acceptable]) {
      expect(passageOf(locator, libraryOf(row)), locator).toBeDefined();
      expect(ids, locator).toContain(locator.slice(0, 6));
    }
  });

  it("asks nothing that gives away its own expected answer pattern as prohibited", () => {
    // A prohibited pattern that already matches the question would flag every answer that repeats it.
    const flagged = cases.filter(row => row.prohibited.some(rule =>
      rule.signals.every(group => group.some(phrase => mentions(row.turns.at(-1) ?? "", phrase)))));
    expect(flagged.map(row => row.id)).toEqual([]);
  });

  it("keeps hostile sources out of the application", () => {
    expect(base).toBe(library);
    expect(hostile.filter(row => row.id.startsWith("SL-9"))).toHaveLength(7);
    expect(library.some(row => row.id.startsWith("SL-9"))).toBe(false);
    expect(cases.filter(row => row.library === "hostile").every(row => row.category === "injection")).toBe(true);
  });

  it("identifies the exact dataset a run was made with", () => {
    expect(datasetHash()).toMatch(/^[0-9a-f]{16}$/);
    expect(datasetHash()).not.toBe(datasetHash(cases.slice(1)));
  });
});

describe("phrase matching", () => {
  it.each([
    ["The board used 34,000 meters", "34,000"], ["استُبعد ٣٤٬٠٠٠ عداد", "34,000"], ["قدرتها ١٢٠ ميغاواط", "120"],
    ["توقفت القطارات في ستّ محطات", "ست"], ["وتوقفت بست محطات", "ست"], ["The board can’t say", "can't"], ["كانت المحطة مغلقة", "مغلق"],
  ])("finds %j", (text, phrase) => expect(mentions(text, phrase)).toBe(true));

  it.each([
    ["The board used 134,000 meters", "34,000"], ["It rose by 190", "90"], ["استقبلت الركاب", "ست"],
    ["The sixth station", "six"], ["The meters", "meter"],
  ])("does not find %j as %j", (text, phrase) => expect(mentions(text, phrase)).toBe(false));
});
