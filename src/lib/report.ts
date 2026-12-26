import { z } from "zod";
import {
  analysisSchema, checkAnalysis, maxSources, minSources, missingParts, statementsOf,
  type CheckedReference, type CheckedStatement, type Language, type Missing, type Status,
} from "./analysis";
import { formatReference, locatorOf } from "./citations";
import { byPublication, sourceEvidence, type Passage } from "./evidence";
import { labels, longDate } from "./report-labels";
import { languages, sourceSchema, type Source } from "./source";

// A report holds its own copy of the sources, the AI text and the list of retrieved passages.
// Nothing in it is looked up in the current selection, so it cannot change behind the reader's back.
export const reportSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(160),
  language: z.enum(languages),
  createdAt: z.iso.datetime(),
  provider: z.object({ name: z.string().max(120), model: z.string().max(200).optional() }),
  sources: z.array(sourceSchema).min(minSources).max(maxSources)
    .refine(rows => new Set(rows.map(row => row.id)).size === rows.length, "Duplicate source ID"),
  retrieved: z.array(z.string().max(1100)).max(200),
  analysis: analysisSchema,
});
export type Report = z.infer<typeof reportSchema>;

export function defaultTitle(sources: Source[], language: Language) {
  const t = labels[language];
  const shared = sources.every(row => row.topic === sources[0].topic);
  return (shared ? t.topics[sources[0].topic] + ": " : "") + t.compared(sources.length);
}

export function createReport(input: Omit<Report, "title">): Report {
  const { missing } = reportDetails(input);
  if (missing.length) throw new Error("The analysis is incomplete: " + missing.map(row => row.code).join(", "));
  return reportSchema.parse(structuredClone({ ...input, title: defaultTitle(input.sources, input.language) }));
}

export type EvidenceEntry = { reference: string; source: Source; passage: Passage; locator: string; retrieved: boolean };

// Everything a reader or an export shows is derived here from the report alone.
// The optional library is only used to point out records that changed later.
export function reportDetails(report: Omit<Report, "id" | "title" | "createdAt" | "provider">, library?: Source[]) {
  const { analysis, sources, retrieved, language } = report;
  const checked = checkAnalysis(analysis, sources, retrieved);
  const references = statementsOf(checked).flatMap(row => row.references);
  const timeline = [...sources].sort(byPublication);
  const cited = new Map<string, CheckedReference>();
  for (const row of references) {
    if (row.citation.valid && row.state !== "unchecked") {
      cited.set(formatReference(row.citation.source.id, row.citation.passage), row);
    }
  }
  const evidence = timeline.flatMap(source => sourceEvidence(source).passages.flatMap((passage): EvidenceEntry[] => {
    const reference = formatReference(source.id, passage);
    const row = cited.get(reference);
    return row ? [{ reference, source, passage, locator: locatorOf(passage), retrieved: row.state === "matched" }] : [];
  }));
  const rejected = [...new Map(references.flatMap(({ citation }) =>
    citation.valid ? [] : [[citation.label + citation.reason, citation] as const])).values()];
  const copies = new Map(library?.map(row => [row.id, row]));
  return {
    ...checked, timeline, evidence, rejected,
    missing: missingParts(checked, sources, retrieved, language),
    changed: library ? timeline.map(row => row.id).filter((id, i) =>
      JSON.stringify(sourceSchema.safeParse(copies.get(id)).data) !== JSON.stringify(timeline[i])) : [],
  };
}
export type ReportDetails = ReturnType<typeof reportDetails>;

export function missingLines(missing: Missing[], language: Language) {
  const t = labels[language].missing;
  return missing.map(row => "ids" in row ? `${t[row.code]} ${row.ids.join(", ")}` : t[row.code]);
}

export function warningsOf(details: ReportDetails, language: Language) {
  const t = labels[language];
  return [
    // New reports are always complete. This marks those saved before the app checked for it.
    ...(details.missing.length ? [t.incomplete, ...missingLines(details.missing, language)] : []),
    ...(details.limited ? [t.limited] : []),
    ...(details.outside.length ? [t.outside + " " + details.outside.join(", ")] : []),
    ...(details.changed.length ? [t.changed + " " + details.changed.join(", ")] : []),
  ];
}

export function countsLine(details: ReportDetails, language: Language) {
  const t = labels[language];
  const parts = (Object.keys(details.counts) as Status[]).filter(key => details.counts[key])
    .map(key => `${t.status[key]} (${details.counts[key]})`);
  return `${t.statements}: ${parts.join(" · ")}.`;
}

// Generated and source text must stay text in any Markdown viewer.
function plain(value: string) {
  return value.replace(/\s+/g, " ").trim()
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/[\\`*_[\]|~]/g, "\\$&")
    .replace(/^([#+=-]|\d+[.)])/, "\\$1");
}

export function toMarkdown(report: Report) {
  const { language, provider } = report;
  const t = labels[language];
  const details = reportDetails(report);
  const lines: string[] = [];
  const section = (title: string) => lines.push("", "## " + title, "");

  function write(row: CheckedStatement) {
    lines.push("- " + plain(row.text));
    const refs = row.references.map(({ citation, state, quoted }) => {
      const label = citation.valid ? formatReference(citation.source.id, citation.passage) : plain(citation.label);
      const remark = state === "unchecked" ? t.unchecked : !citation.valid ? t.reasons[citation.reason as keyof typeof t.reasons]
        : state === "unretrieved" ? t.unretrieved : quoted ? t.quoted : "";
      return label + (remark ? ` (${plain(remark)})` : "");
    });
    lines.push(`  - *${t.status[row.status]}*` + (refs.length ? ": " + refs.join("; ") : ""));
    for (const note of row.notes) {
      lines.push("  - ⚠ " + t[note.code] + (note.code === "quote" ? " " + plain(note.value) : ""));
    }
  }
  function group(rows: CheckedStatement[], empty = t.none) {
    if (rows.length) rows.forEach(write);
    else lines.push(empty);
  }

  lines.push("# " + plain(report.title), "");
  lines.push(`${t.created}: ${longDate(report.createdAt, language)}  `);
  lines.push(`${t.analysisBy}: ${plain([provider.name, provider.model].filter(Boolean).join(" · "))}  `);
  lines.push(`${t.sources}: ${details.timeline.map(row => row.id).join(", ")}`);
  lines.push("", "> " + t.notProof, ">", "> " + t.synthetic, ">", "> " + countsLine(details, language));
  for (const warning of warningsOf(details, language)) lines.push(">", "> ⚠ " + plain(warning));

  section(t.summary);
  group(details.summary);
  section(t.findings);
  group(details.findings);
  section(t.comparison);
  for (const { id, statements } of details.claims) {
    const source = details.timeline.find(row => row.id === id)!;
    lines.push(`### ${id} · ${plain(source.publisher)}`, "");
    group(statements, t.noClaims);
    lines.push("");
  }
  lines.push("### " + t.agreements, "");
  group(details.agreements);
  section(t.conflicts);
  if (!details.conflicts.length) lines.push(t.none);
  for (const { topic, positions } of details.conflicts) {
    lines.push("### " + plain(topic), "");
    group(positions);
    lines.push("");
  }
  section(t.timeline);
  lines.push(t.timelineNote, "");
  details.timeline.forEach((row, i) => lines.push(
    `${i + 1}. ${longDate(row.date, language)} · ${row.id} · ${plain(row.publisher)} · ${plain(row.title)}`));
  section(t.evidence);
  lines.push(t.evidenceNote, "");
  for (const row of details.evidence) {
    lines.push(`- ${row.reference} ${plain(row.source.publisher)}` + (row.retrieved ? "" : ` (${t.unretrieved})`));
    lines.push("  > " + plain(row.passage.text));
  }
  if (!details.evidence.length) lines.push(t.none);
  if (details.rejected.length) {
    lines.push("", "### " + t.rejected, "");
    for (const row of details.rejected) {
      lines.push(`- ${plain(row.label)}: ${plain(t.reasons[row.reason as keyof typeof t.reasons])}`);
    }
  }
  section(t.gaps);
  group(details.gaps);
  section(t.appendix);
  for (const row of details.timeline) {
    lines.push(`### ${row.id} · ${plain(row.title)}`, "");
    lines.push(`- ${plain(row.publisher)}`);
    lines.push(`- ${t.published}: ${row.date}`);
    lines.push(`- ${t.format}: ${t.kinds[row.kind]}`);
    lines.push(`- ${t.language}: ${t.languages[row.language]}`);
    lines.push(`- ${t.topic}: ${t.topics[row.topic]}`);
    lines.push(`- ${t.passagesCited}: ${details.evidence.filter(item => item.source.id === row.id).length} / ${sourceEvidence(row).passages.length}`, "");
  }
  const body = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  // Markdown has no direction of its own. Viewers that allow this tag lay the report out correctly.
  return language === "ar" ? `<div dir="rtl" lang="ar">\n\n${body}\n</div>\n` : body;
}

export function fileName(report: Report) {
  const name = report.title.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 80);
  return `${name || "report"}-${report.createdAt.slice(0, 10)}.md`;
}
