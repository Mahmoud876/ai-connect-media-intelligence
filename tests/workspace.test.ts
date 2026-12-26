import { expect, it } from "vitest";
import { library } from "../src/lib/library";
import {
  historySnapshot, initialState, resolveLink, restoreWorkspace, sourceLink, toggleGroup, visibleSources,
} from "../src/lib/workspace";

it("restores known IDs once and recovers individual invalid preferences", () => {
  const state = restoreWorkspace(JSON.stringify({
    saved: ["SL-101", "SL-101", "SL-777"], selected: ["SL-106"], active: "SL-999",
    language: "Arabic", query: "x".repeat(101), view: "Unknown", collapsed: true, unexpected: 1,
  }), library);
  expect(state).toEqual({ ...initialState, saved: ["SL-101"], selected: ["SL-106"], language: "Arabic", collapsed: true });
  expect(restoreWorkspace("{", library)).toEqual(initialState);
  expect(restoreWorkspace(null, library)).toEqual(initialState);
});

it("only toggles visible IDs and keeps selections outside the current filter", () => {
  const group = ["SL-102", "SL-103"];
  const selected = toggleGroup(["SL-101", "SL-102"], group);
  expect(selected).toEqual(["SL-101", "SL-102", "SL-103"]);
  expect(toggleGroup(selected, group)).toEqual(["SL-101"]);
  expect(visibleSources(library, { ...initialState, selected, view: "Selected", language: "Arabic" })
    .map(row => row.id)).toEqual(["SL-103"]);
});

it("resolves source links across filters without losing saved IDs", () => {
  const saved = { ...initialState, saved: ["SL-106"], query: "noon output" };
  expect(resolveLink(saved, library, "SL-109").query).toBe("noon output");
  expect(resolveLink(saved, library, "SL-102")).toMatchObject({
    query: "", reading: true, saved: ["SL-106"], active: "SL-102",
  });
  expect(resolveLink(saved, library, "SL-999").reading).toBe(false);
});

it("copies only a source ID and keeps selections out of navigation history", () => {
  expect(sourceLink("http://localhost:3000/?search=private#section", "SL-102"))
    .toBe("http://localhost:3000/?source=SL-102");
  const snapshot = historySnapshot({ ...initialState, selected: ["SL-101"], saved: ["SL-102"] });
  expect(snapshot).not.toHaveProperty("selected");
  expect(snapshot).not.toHaveProperty("saved");
});
