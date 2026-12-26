import { analysisSchema } from "../../src/lib/analysis";
import { formatReference } from "../../src/lib/citations";
import { sourceEvidence } from "../../src/lib/evidence";
import { library } from "../../src/lib/library";
import { createReport, type Report } from "../../src/lib/report";
import type { Source } from "../../src/lib/source";

// Written by hand for tests. None of this is model output.
export const railIds = ["SL-105", "SL-108", "SL-102"];
export const rail: Source[] = library.filter(row => railIds.includes(row.id));

const six = { ref: "[SL-102 00:12 | Nadia Saleh]", quote: "We counted six open stations." };
const sixArabic = { ref: "[SL-108 §1]", quote: "ست محطات فقط" };
const eight = { ref: "[SL-105 §1]" };

export const english = {
  summary: [{ text: "Scripted test text. Two outlets counted six open stations, and the transit chief said eight.", evidence: [six, sixArabic, eight] }],
  findings: [
    { text: "East Market and Hill Gate were reported closed.", evidence: [six, sixArabic] },
    { text: "Ridership doubled in the first week.", evidence: [] },
  ],
  claims: [
    { source: "SL-102", statements: [{ text: "Six stations were open.", evidence: [six] }] },
    { source: "SL-105", statements: [{ text: "All eight stations admitted passengers.", evidence: [eight] }] },
    { source: "SL-108", statements: [{ text: "Trains stopped at six of eight stations.", evidence: [sixArabic] }] },
  ],
  agreements: [{ text: "Scripted test text. Bayline TV and أخبار المرسى both counted six stations.", evidence: [six, sixArabic] }],
  conflicts: [{
    topic: "How many stations opened",
    positions: [
      { text: "Six stations opened.", evidence: [six, sixArabic] },
      { text: "All eight opened.", evidence: [eight] },
    ],
  }],
  gaps: [
    { text: "No ticket scans were released for the individual stops.", evidence: [{ ref: "[SL-105 §2]" }] },
    { text: "No source gives an opening date for the two stations.", evidence: [] },
  ],
};

export const arabic = {
  summary: [{ text: "نص اختبار مكتوب مسبقًا. أحصت جهتان ست محطات، وقال رئيس هيئة النقل إنها ثمانٍ.", evidence: [six, sixArabic, eight] }],
  findings: [{ text: "أفادت Bayline TV بإغلاق محطتين.", evidence: [six] }],
  claims: [{ source: "SL-108", statements: [{ text: "توقفت القطارات في ست محطات.", evidence: [sixArabic] }] }],
  agreements: [],
  conflicts: [{ topic: "عدد المحطات المفتوحة", positions: [
    { text: "ست محطات.", evidence: [sixArabic] }, { text: "ثماني محطات.", evidence: [eight] },
  ] }],
  gaps: [{ text: "لا يذكر أي مصدر موعد فتح المحطتين.", evidence: [] }],
};

// The answer from the Phase 5 review that was wrongly accepted as a finished analysis.
export const unsupported = { summary: ["A single unsupported sentence."] };

export const railReferences = rail.flatMap(row => sourceEvidence(row).passages.map(passage => formatReference(row.id, passage)));

export function savedReport(id: string, title = "Saved " + id): Report {
  return { ...createReport({ id, createdAt: "2026-12-26T12:00:00.000Z", language: "en", analysis: analysisSchema.parse(english),
    provider: { name: "Scripted" }, sources: rail, retrieved: railReferences }), title };
}
