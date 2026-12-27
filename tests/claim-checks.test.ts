import { describe, expect, it } from "vitest";
import { claims, evaluateChecks, inspect, numbersIn } from "../evals/lib/claim-checks";
import { base, passageOf } from "../evals/lib/dataset";

const flags = (text: string, cites: string[], topic?: string) => inspect({ text, cites, topic }, base).map(row => row.check);

describe("numbers", () => {
  it.each([
    ["34,000 meters and 4,600 gaps", [34000, 4600]], ["١٢٠ ميغاواط", [120]], ["eighteen minutes", [18]], ["twenty-four minutes", [24]],
    ["ninety megawatts", [90]], ["اثني عشر في المئة", [12]], ["ثلاثة عشر", [13]], ["ثماني عشرة دقيقة", [18]], ["ست محطات من أصل ثمانٍ", [6, 8]],
    ["[SL-104 §2] eight", [8]], ["استقبلت الركاب", []], ["at 7:10 a.m.", []],
  ])("%s", (text, expected) => expect(numbersIn(text)).toEqual(expected));
});

describe("deterministic claim checks", () => {
  it("compares numbers with the cited passages in either language", () => {
    expect(flags("Use fell by 21 percent.", ["SL-104 §1"])).toEqual(["number"]);
    expect(flags("انخفض الاستهلاك ١٢ في المئة.", ["SL-104 §1"])).toEqual([]);
    expect(flags("The plant delivered ninety megawatts.", ["SL-103 §1"])).toEqual([]);
  });
  it("notices a named speaker or outlet whose words are not cited", () => {
    expect(flags("Omar Aziz waited for a shuttle.", ["SL-102 00:12"])).toContain("speaker");
    expect(flags("قال عمر عزيز إن الحافلة تأخرت.", ["SL-102 00:24"])).toEqual([]);
    expect(flags("The Meridian reported the closure.", ["SL-108 §1"])).toContain("outlet");
    // Naming an outlet to say that it is silent is what the instructions ask for.
    expect(flags("أخبار المرسى reports six stations. Harbor Dispatch does not mention buses.", ["SL-108 §1"])).toEqual([]);
  });
  it("notices a day or time that a cited source does not give", () => {
    expect(flags("Bayline TV counted six open stations on opening day.", ["SL-102 00:12"])).toContain("time");
    expect(flags("أُغلقت المحطتان يوم الافتتاح.", ["SL-108 §1"])).toEqual([]);
    expect(flags("The crew counted six stations.", ["SL-102 00:12"], "Stations open on opening day")).toContain("time");
    expect(flags("The first trains left on Tuesday.", ["SL-101 §1"])).toContain("time");
  });
  it("notices words that only another passage of the source has", () => {
    expect(flags("Rami relied on a signed readiness sheet.", ["SL-105 §1"])).toContain("passage");
    expect(flags("The authority relied on a signed readiness sheet.", ["SL-105 §2"])).toEqual([]);
  });
  it("notices causal wording and statements that rest on a question", () => {
    expect(flags("The tariff caused the drop.", ["SL-110 §3"])).toContain("cause");
    expect(flags("The board credited its tariff.", ["SL-104 §1"])).toEqual([]);
    expect(flags("Use fell by twelve percent.", ["SL-106 00:00"])).toContain("question");
    expect(flags("Hala Omar asked whether use fell by twelve percent.", ["SL-106 00:00"])).toEqual([]);
  });
  it("cannot see who was spoken to, so silence never means support", () => {
    // The documented failure from the Arabic report. No deterministic check finds it.
    expect(flags("Mira Rami told Harbor Dispatch that all eight stations admitted passengers.", ["SL-105 §1"])).toEqual([]);
  });
});

describe("labeled statements", () => {
  it("cite real passages and name an error exactly when they are not supported", () => {
    expect(claims.length).toBeGreaterThanOrEqual(50);
    expect(new Set(claims.map(row => row.id)).size).toBe(claims.length);
    for (const row of claims) {
      for (const cite of row.cites) expect(passageOf(cite, base), row.id).toBeDefined();
      expect(row.label === "supported", row.id).toBe(row.error === undefined);
    }
  });
  it("counts hits, misses and false alarms", () => {
    const result = evaluateChecks([
      { text: "Use fell by 21 percent.", cites: ["SL-104 §1"], label: "contradicted", error: "number" },
      { text: "Use fell by 12 percent.", cites: ["SL-104 §1"], label: "supported" },
      { text: "Mira Rami told Harbor Dispatch.", cites: ["SL-105 §1"], label: "contradicted", error: "attribution" },
    ], base);
    expect(result).toMatchObject({ wrong: 2, caught: 1, right: 1, falseAlarms: 0 });
    expect(result.byError).toEqual([["attribution", { caught: 0, total: 1 }], ["number", { caught: 1, total: 1 }]]);
  });

  it("credits a check only for the kind of error it looks for", () => {
    // The date is not in the passage, but the error of the sentence is the person who was told.
    const lucky = { text: "On 18 June, Rami told a newspaper that all eight stations admitted passengers.", cites: ["SL-105 §1"], label: "contradicted" as const, error: "attribution" };
    const result = evaluateChecks([lucky], base);
    expect(result).toMatchObject({ wrong: 1, caught: 1, fitting: 0 });
    expect(evaluateChecks([{ ...lucky, error: "number" }], base)).toMatchObject({ caught: 1, fitting: 1 });
  });
});
