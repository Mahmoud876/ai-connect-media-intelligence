import { expect, it } from "vitest";
import { maxSources, minSources } from "../src/lib/analysis";
import { examples } from "../src/lib/examples";
import { library } from "../src/lib/library";
import { initialState, restoreWorkspace } from "../src/lib/workspace";

it.each(examples)("$title compares known sources on one topic in both languages", ({ ids }) => {
  const rows = library.filter(row => ids.includes(row.id));
  expect(rows).toHaveLength(ids.length);
  expect(ids.length).toBeGreaterThanOrEqual(minSources);
  expect(ids.length).toBeLessThanOrEqual(maxSources);
  expect(new Set(rows.map(row => row.topic)).size).toBe(1);
  expect(new Set(rows.map(row => row.language))).toEqual(new Set(["en", "ar"]));
});

it("describes each disagreement with figures that its sources contain", () => {
  const text = (id: string) => JSON.stringify(library.find(row => row.id === id));
  expect(examples.map(row => row.ids[0])).toEqual(["SL-103", "SL-102", "SL-104"]);
  expect(examples[0].text).toMatch(/120 megawatts.*90/);
  expect(text("SL-114")).toContain("120 megawatts");
  expect(text("SL-109")).toContain("The export meter shows 90 megawatts");
  expect(examples[1].text).toMatch(/eight.*six/);
  expect(text("SL-105")).toContain("All eight stations");
  expect(text("SL-102")).toContain("six open stations");
  expect(text("SL-108")).toContain("ست محطات فقط");
  expect(examples[2].text).toMatch(/12 percent.*3/);
  expect(text("SL-104")).toContain("12 percent");
  expect(text("SL-106")).toContain("ثلاثة في المئة");
});

it("introduces the workflow until it was closed once", () => {
  expect(initialState.welcome).toBe(true);
  expect(restoreWorkspace(JSON.stringify({ welcome: false, saved: ["SL-101"] }), library)).toMatchObject({ welcome: false, saved: ["SL-101"] });
  // A workspace stored before this setting existed keeps everything else.
  expect(restoreWorkspace(JSON.stringify({ saved: ["SL-101"] }), library)).toMatchObject({ welcome: true, saved: ["SL-101"] });
});
