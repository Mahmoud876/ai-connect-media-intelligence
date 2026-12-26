import { reportSchema, type Report } from "./report";

export const reportsKey = "signallens.reports.v1";
const copyPrefix = reportsKey + ".damaged-";
// Longer than any report the schema allows, so a scan of damaged text stays bounded.
const maxReportLength = 1_000_000;

// A report to save, or null for one to remove, by ID.
type Changes = ReadonlyMap<string, Report | null>;
export type StoredReports = {
  reports: Report[];
  unreadable: number; // Entries of a readable list that this version cannot use. They stay stored.
  damaged: boolean; // The list itself cannot be read. Only recover() may replace it.
  held: string[]; // Reports that exist in this tab only.
  failed: boolean; // Storage is full or blocked.
  copies: string[]; // Keys of damaged originals kept by a recovery.
};
export const noReports: StoredReports = { reports: [], unreadable: 0, damaged: false, held: [], failed: false, copies: [] };

function entries(raw: string | null): unknown[] | null {
  if (raw === null) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

const idOf = (value: unknown) => value && typeof value === "object" && "id" in value ? value.id : undefined;

function change(rows: unknown[], changes: Changes) {
  for (const [id, report] of changes) {
    if (!report) rows = rows.filter(row => idOf(row) !== id);
    else if (rows.some(row => idOf(row) === id)) rows = rows.map(row => idOf(row) === id ? report : row);
    else rows = [report, ...rows];
  }
  return rows;
}

// The text of the object that opens at this brace, or nothing if it never closes.
function objectAt(raw: string, start: number) {
  const end = Math.min(raw.length, start + maxReportLength);
  let depth = 0;
  let quoted = false;
  for (let i = start; i < end; i++) {
    const char = raw[i];
    if (char === "\\" && quoted) i++;
    else if (char === '"') quoted = !quoted;
    else if (!quoted && char === "{") depth++;
    else if (!quoted && char === "}" && --depth === 0) return raw.slice(start, i + 1);
  }
}

// Finds the reports that are still whole. Each must pass the schema as it stands. Nothing is repaired.
function salvage(raw: string) {
  const found = new Map<string, Report>();
  for (let i = raw.indexOf("{"); i !== -1; i = raw.indexOf("{", i)) {
    const text = objectAt(raw, i);
    let report: Report | undefined;
    try {
      report = text ? reportSchema.safeParse(JSON.parse(text)).data : undefined;
    } catch {}
    if (report && !found.has(report.id)) found.set(report.id, report);
    i += report ? text!.length : 1;
  }
  return [...found.values()];
}

// Every write starts from what storage holds now, so another tab's reports survive. Changes that could not
// be written are held here and go along with the next write. Text that cannot be read is never written over.
export function createReportStore(area: () => Storage) {
  const listeners = new Set<() => void>();
  let changes: Changes = new Map();
  let failed = false;
  let shown = noReports;
  let basis: unknown[] = [];

  function read() {
    try {
      const storage = area();
      const copies = Array.from({ length: storage.length }, (_, i) => storage.key(i) ?? "")
        .filter(key => key.startsWith(copyPrefix)).sort();
      return { raw: storage.getItem(reportsKey), copies, blocked: false };
    } catch {
      return { raw: null, copies: [], blocked: true };
    }
  }
  function put(key: string, value: string) {
    try {
      area().setItem(key, value);
      return area().getItem(key) === value;
    } catch {
      return false;
    }
  }
  function drop(key: string) {
    try {
      area().removeItem(key);
    } catch {}
  }
  const announce = () => listeners.forEach(listener => listener());

  function flush() {
    if (changes.size) {
      const { raw, blocked } = read();
      const rows = blocked ? null : entries(raw);
      const written = !!rows && put(reportsKey, JSON.stringify(change(rows, changes)));
      if (written) changes = new Map();
      // A damaged list has its own notice. It says nothing about free space.
      failed = !written && (blocked || !!rows);
    }
    announce();
  }
  function apply(id: string, report: Report | null) {
    changes = new Map([...changes, [id, report]]);
    flush();
  }

  return {
    save: (report: Report) => apply(report.id, report),
    remove: (id: string) => apply(id, null),
    flush,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    snapshot(): StoredReports {
      const { raw, copies } = read();
      const now = [raw, changes, failed, copies.join()];
      if (now.some((value, i) => value !== basis[i])) {
        basis = now;
        const stored = entries(raw);
        const rows = change(stored ?? [], changes);
        const reports = rows.flatMap(row => reportSchema.safeParse(row).data ?? []);
        shown = { reports, unreadable: rows.length - reports.length, damaged: !stored, failed, copies,
          held: [...changes].flatMap(([id, report]) => report ? [id] : []) };
      }
      return shown;
    },
    damagedData: () => read().raw ?? "",
    // Returns how many reports were found, or null if nothing could be changed. The original is copied
    // first. Only a caller that has already given the reader a copy may skip that.
    recover(keepCopy = true): number | null {
      const { raw, copies, blocked } = read();
      if (blocked) return null;
      if (raw === null || entries(raw)) {
        flush();
        return 0;
      }
      const reports = salvage(raw);
      let n = 1;
      while (copies.includes(copyPrefix + n)) n++;
      const key = copyPrefix + n;
      const done = (!keepCopy || put(key, raw)) && put(reportsKey, JSON.stringify(change(reports, changes)));
      if (done) {
        changes = new Map();
        failed = false;
      } else if (keepCopy) drop(key);
      announce();
      return done ? reports.length : null;
    },
    readCopy: (key: string) => {
      try {
        return area().getItem(key) ?? "";
      } catch {
        return "";
      }
    },
    deleteCopy(key: string) {
      if (key.startsWith(copyPrefix)) drop(key);
      announce();
    },
  };
}
