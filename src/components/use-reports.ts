import { useSyncExternalStore } from "react";
import { readReports, removeReport, reportsKey, saveReport } from "@/lib/report-store";
import type { Report } from "@/lib/report";

const empty = { ...readReports(null), failed: false };
const listeners = new Set<() => void>();
let shown = empty;
let shownRaw: string | null = null;
// Holds the reports once a write fails, so they stay usable until the tab closes.
let kept: string | null = null;
let failed = false;

function stored() {
  if (failed) return kept;
  try {
    return localStorage.getItem(reportsKey);
  } catch {
    return kept;
  }
}

function snapshot() {
  const raw = stored();
  if (raw !== shownRaw || shown.failed !== failed) {
    shownRaw = raw;
    shown = { ...readReports(raw), failed };
  }
  return shown;
}

function subscribe(listener: () => void) {
  const follow = (event: StorageEvent) => { if (event.key === reportsKey || event.key === null) listener(); };
  listeners.add(listener);
  window.addEventListener("storage", follow);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", follow);
  };
}

function write(raw: string) {
  kept = raw;
  try {
    localStorage.setItem(reportsKey, raw);
    failed = false;
  } catch {
    failed = true;
  }
  listeners.forEach(listener => listener());
}

export const save = (report: Report) => write(saveReport(stored(), report));
export const remove = (id: string) => write(removeReport(stored(), id));

export function useReports() {
  return useSyncExternalStore(subscribe, snapshot, () => empty);
}
