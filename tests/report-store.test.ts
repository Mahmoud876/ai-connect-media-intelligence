import { describe, expect, it, vi } from "vitest";
import { createReportStore, reportsKey } from "../src/lib/report-store";
import { savedReport } from "./fixtures/analysis";

// Behaves like localStorage: a write over the limit throws and changes nothing.
class Shelf implements Storage {
  rows = new Map<string, string>();
  constructor(public limit = Infinity) {}
  get length() { return this.rows.size; }
  key(index: number) { return [...this.rows.keys()][index] ?? null; }
  getItem(key: string) { return this.rows.get(key) ?? null; }
  removeItem(key: string) { this.rows.delete(key); }
  clear() { this.rows.clear(); }
  setItem(key: string, value: string) {
    const used = [...this.rows].reduce((sum, [name, text]) => sum + (name === key ? 0 : text.length), 0);
    if (used + value.length > this.limit) throw new DOMException("full", "QuotaExceededError");
    this.rows.set(key, value);
  }
}

const one = savedReport("one");
const two = savedReport("two");
const next = savedReport("next");
const size = JSON.stringify([one]).length;
const copyKey = reportsKey + ".damaged-1";
function open(raw?: string, limit?: number) {
  const shelf = new Shelf();
  if (raw !== undefined) shelf.setItem(reportsKey, raw);
  if (limit !== undefined) shelf.limit = limit;
  return { shelf, store: createReportStore(() => shelf) };
}
const ids = (store: ReturnType<typeof createReportStore>) => store.snapshot().reports.map(row => row.id);

describe("report storage", () => {
  it("saves, renames and removes, starting from what other tabs stored", () => {
    const { shelf, store } = open(JSON.stringify([{ future: true }]));
    store.save(one);
    createReportStore(() => shelf).save(two);
    store.save({ ...one, title: "Renamed" });
    expect(store.snapshot()).toMatchObject({ reports: [{ id: "two" }, { id: "one", title: "Renamed" }],
      unreadable: 1, damaged: false, held: [], failed: false });
    store.remove("two");
    expect(ids(store)).toEqual(["one"]);
    expect(JSON.parse(shelf.getItem(reportsKey)!)).toContainEqual({ future: true });
    // React compares snapshots by identity.
    expect(store.snapshot()).toBe(store.snapshot());
  });

  it.each([
    ["cut off", JSON.stringify([one, two]).slice(0, -30)], ["not a list", JSON.stringify({ version: 2, reports: [one] })],
    ["text", '"reports"'], ["null", "null"], ["empty", ""],
  ])("never writes over a collection that is %s", (_, raw) => {
    const { shelf, store } = open(raw);
    expect(store.snapshot()).toMatchObject({ reports: [], damaged: true });
    store.save(next);
    store.save({ ...next, title: "Renamed" });
    store.remove("one");
    expect(shelf.getItem(reportsKey)).toBe(raw);
    expect(shelf.length).toBe(1);
    // The new report stays usable in this tab.
    expect(store.snapshot()).toMatchObject({ reports: [{ id: "next", title: "Renamed" }], damaged: true, held: ["next"] });
    expect(store.damagedData()).toBe(raw);
  });

  it("recovers intact reports, adds the tab's own and keeps the original", () => {
    const broken = JSON.stringify(savedReport("three")).replace('"title":"', '"title":');
    const raw = `[${JSON.stringify(one)},${broken},${JSON.stringify(two)},{"id":"cut`;
    const { shelf, store } = open(raw);
    store.save(next);
    expect(store.recover()).toBe(2);
    expect(ids(store)).toEqual(["next", "one", "two"]);
    expect(store.snapshot()).toMatchObject({ damaged: false, held: [], failed: false, copies: [copyKey] });
    expect(store.snapshot().reports[1]).toEqual(one);
    expect(shelf.getItem(copyKey)).toBe(raw);
    expect(store.readCopy(copyKey)).toBe(raw);
    expect(ids(createReportStore(() => shelf))).toEqual(["next", "one", "two"]);
    store.deleteCopy(copyKey);
    expect(store.snapshot().copies).toEqual([]);
    expect(ids(store)).toEqual(["next", "one", "two"]);
  });

  it("finds reports inside an unknown wrapper and lists a repeated one once", () => {
    const { store } = open(JSON.stringify({ version: 2, reports: [one, one, two] }));
    expect(store.recover()).toBe(2);
    expect(ids(store)).toEqual(["one", "two"]);
  });

  it("never replaces an earlier copy or deletes anything but a copy", () => {
    const { shelf, store } = open("{first");
    store.recover();
    shelf.setItem(reportsKey, "{second");
    store.recover();
    expect(store.snapshot().copies.map(key => shelf.getItem(key))).toEqual(["{first", "{second"]);
    store.save(one);
    store.deleteCopy(reportsKey);
    expect(ids(store)).toEqual(["one"]);
  });

  it("does nothing on recovery when the collection is readable", () => {
    const raw = JSON.stringify([one, { future: true }]);
    const { shelf, store } = open(raw);
    store.recover();
    store.recover(false);
    expect(shelf.getItem(reportsKey)).toBe(raw);
    expect(store.snapshot().copies).toEqual([]);
  });

  it("changes nothing when there is no room for the copy, unless told to go on without one", () => {
    const raw = JSON.stringify([one]) + "}";
    const { shelf, store } = open(raw, size + 500);
    expect(store.recover()).toBeNull();
    expect([...shelf.rows]).toEqual([[reportsKey, raw]]);
    expect(store.snapshot().damaged).toBe(true);
    expect(store.recover(false)).toBe(1);
    expect(ids(store)).toEqual(["one"]);
    expect(store.snapshot().copies).toEqual([]);
  });

  it("takes the copy back when the recovered list does not fit", () => {
    const raw = JSON.stringify([one]) + "}";
    const { shelf, store } = open(raw, size * 2 + 500);
    store.save(next);
    store.save(two);
    expect(store.recover()).toBeNull();
    expect([...shelf.rows]).toEqual([[reportsKey, raw]]);
    expect(ids(store)).toEqual(["two", "next"]);
  });

  it("keeps stored reports when space runs out and saves the held ones once there is room", () => {
    const { shelf, store } = open(JSON.stringify([one]), size + 500);
    store.save(two);
    expect(store.snapshot()).toMatchObject({ reports: [{ id: "two" }, { id: "one" }], held: ["two"], failed: true, damaged: false });
    expect(JSON.parse(shelf.getItem(reportsKey)!)).toEqual([one]);
    // Another tab changes the list meanwhile. The later write must not undo that.
    shelf.setItem(reportsKey, JSON.stringify([savedReport("ten")]));
    expect(ids(store)).toEqual(["two", "ten"]);
    store.remove("ten");
    expect(store.snapshot()).toMatchObject({ reports: [{ id: "two" }], held: [], failed: false });
    expect(ids(createReportStore(() => shelf))).toEqual(["two"]);
  });

  it("works in memory when the browser blocks storage", () => {
    const store = createReportStore(() => { throw new DOMException("blocked", "SecurityError"); });
    const heard = vi.fn();
    store.subscribe(heard);
    store.save(one);
    expect(heard).toHaveBeenCalled();
    expect(store.snapshot()).toMatchObject({ reports: [{ id: "one" }], held: ["one"], failed: true, damaged: false });
    expect(store.recover()).toBeNull();
    store.remove("one");
    expect(ids(store)).toEqual([]);
  });
});
