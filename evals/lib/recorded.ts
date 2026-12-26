import { analysisSchema, type Analysis, type Language } from "../../src/lib/analysis";
import { formatReference } from "../../src/lib/citations";
import { sourceEvidence } from "../../src/lib/evidence";
import { labels } from "../../src/lib/report-labels";
import { cases, datasetHash, scopeOf } from "./dataset";
import type { Run } from "./schema";

const unescape = (text: string) => text.replace(/\\([\\`*_[\]|~#+=.)-])/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
type Row = Analysis["summary"][number];

// Reads the AI text back out of a report that the application exported. The export does not keep the exact
// words of an attached quotation, only that they matched, so quotations are left out.
export function readReport(markdown: string) {
  const lines = markdown.replace(/\r/g, "").split("\n");
  const language: Language = lines.some(line => line.startsWith('<div dir="rtl"')) ? "ar" : "en";
  const t = labels[language];
  const field = (name: string) => lines.find(line => line.startsWith(name + ": "))!.slice(name.length + 2).trim();
  const [name, model] = unescape(field(t.analysisBy)).split(" · ");
  const ids = field(t.sources).split(", ");
  const analysis: Analysis = { summary: [], findings: [], claims: [], agreements: [], conflicts: [], gaps: [] };
  let section = "";
  let rows: Row[] | null = null;
  for (const line of lines) {
    if (line.startsWith("## ")) {
      section = line.slice(3);
      rows = section === t.summary ? analysis.summary : section === t.findings ? analysis.findings : section === t.gaps ? analysis.gaps : null;
    } else if (line.startsWith("### ")) {
      const heading = unescape(line.slice(4));
      if (section === t.conflicts) {
        rows = [];
        analysis.conflicts.push({ topic: heading, positions: rows });
      } else if (section === t.comparison && heading === t.agreements) rows = analysis.agreements;
      else if (section === t.comparison) {
        rows = [];
        analysis.claims.push({ source: heading.slice(0, 6), statements: rows });
      } else rows = null;
    } else if (rows && line.startsWith("- ")) rows.push({ text: unescape(line.slice(2)), evidence: [] });
    else if (rows?.length && line.startsWith("  - *")) {
      rows.at(-1)!.evidence = (line.match(/\[SL-[^\]]*\]/g) ?? []).map(ref => ({ ref }));
    }
  }
  return { language, ids, provider: { name, model: model ?? null }, analysis: analysisSchema.parse(analysis) };
}

// Three comparisons from the live sessions of 26 December 2026, matched to the cases that ask for the same thing.
export const recorded = { "rail-english": "report-01", "rail-arabic": "report-02", "water-english": "report-03" } as const;

export function recordedRun(files: Record<keyof typeof recorded, string>): Run {
  const read = (Object.keys(recorded) as (keyof typeof recorded)[]).map(name => ({ id: recorded[name], report: readReport(files[name]) }));
  return {
    version: 1, id: "2026-12-26-grok-reports", kind: "reconstructed",
    note: "Read back from three reports downloaded from the application during the manual live sessions. " +
      "Times were not measured. Each comparison made one compare_sources call, which returned every passage.",
    startedAt: "2026-12-26T20:24:00.000Z", dataset: datasetHash(), commit: "e8a7ca3 and 2433677",
    provider: read[0].report.provider,
    results: read.map(({ id, report }) => {
      const row = cases.find(item => item.id === id)!;
      const sources = scopeOf(row);
      if (row.language !== report.language || [...report.ids].sort().join() !== sources.map(source => source.id).sort().join()) {
        throw new Error("The report does not belong to " + id);
      }
      return {
        case: id, startedAt: null,
        turns: [{
          question: "", answer: JSON.stringify(report.analysis), status: "done" as const, error: null, ms: null, firstTextMs: null,
          tools: [{ name: "compare_sources", args: { sourceIds: report.ids }, error: null }],
          retrieved: sources.flatMap(source => sourceEvidence(source).passages.map(passage => formatReference(source.id, passage))),
        }],
      };
    }),
  };
}
