import { reportSchema, type Report } from "./report";

export const reportsKey = "signallens.reports.v1";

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

export function readReports(raw: string | null): { reports: Report[]; unreadable: number } {
  const rows = entries(raw);
  if (!rows) return { reports: [], unreadable: 1 };
  const reports = rows.flatMap(row => reportSchema.safeParse(row).data ?? []);
  return { reports, unreadable: rows.length - reports.length };
}

// Both changes start from what storage holds now, so a report saved in another tab survives,
// and so does an entry this version cannot read.
export function saveReport(raw: string | null, report: Report) {
  const rows = entries(raw) ?? [];
  const known = rows.some(row => idOf(row) === report.id);
  return JSON.stringify(known ? rows.map(row => idOf(row) === report.id ? report : row) : [report, ...rows]);
}

export function removeReport(raw: string | null, id: string) {
  return JSON.stringify((entries(raw) ?? []).filter(row => idOf(row) !== id));
}
