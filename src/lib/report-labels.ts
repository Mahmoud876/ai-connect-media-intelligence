import type { Language, Missing, Status } from "./analysis";
import { maxReferences, reasons } from "./citations";
import type { Source } from "./source";

type Reason = (typeof reasons)[keyof typeof reasons];

const en = {
  summary: "Executive summary",
  findings: "Key findings",
  comparison: "Source comparison",
  claims: "Key claims",
  agreements: "Agreements",
  conflicts: "Conflicting claims",
  timeline: "Publication timeline",
  evidence: "Evidence references",
  rejected: "References that failed the check",
  gaps: "Information gaps",
  appendix: "Source appendix",
  created: "Created",
  sources: "Sources",
  analysisBy: "AI text by",
  synthetic: "All sources are fictional sample data.",
  notProof: "AI statements are interpretation. “References matched” means that the cited passages exist and were retrieved for this report. It does not mean that they prove the statement.",
  timelineNote: "Sorted by the app from the publication dates in the source records. These are not the dates of the events.",
  evidenceNote: "Original passages, copied from the source records without changes.",
  status: {
    matched: "References matched",
    review: "Check references",
    unsupported: "No supporting passage",
    unlocated: "AI observation, no passage cited",
  } satisfies Record<Status, string>,
  statements: "AI statements",
  quoted: "Quote matched",
  unretrieved: "Not retrieved for this report",
  unchecked: "Not checked",
  oneSource: "Presented as an agreement, but the evidence comes from one source.",
  otherSource: "Cites a different source than the one it is listed under.",
  quote: "Quoted words not found in the cited passages:",
  limited: `More than ${maxReferences} different references. The rest were not checked.`,
  incomplete: "This report rests on an incomplete analysis.",
  missing: {
    withheld: "The content guard kept these sources from the AI, because their text holds an internal tool name or a secret:",
    unread: "The AI did not read these sources, so there is no evidence from them:",
    uncited: "No statement cites a retrieved passage from these sources:",
    uncompared: "The AI did not compare the sources. Its claims, agreements and conflicts cite fewer than two of them.",
    wrongLanguage: "Most of the AI text is not in the language chosen for this report.",
  } satisfies Record<Missing["code"], string>,
  outside: "The AI also listed claims for sources outside this comparison. They are left out:",
  changed: "The library copy of these sources has changed since this report was created. The report keeps the earlier text:",
  noClaims: "The AI listed no claims for this source.",
  none: "The AI listed nothing here.",
  passagesCited: "Passages cited",
  published: "Published",
  format: "Type",
  language: "Original language",
  topic: "Topic",
  kinds: { Article: "Article", "Video transcript": "Video transcript", Document: "Document" } satisfies Record<Source["kind"], string>,
  languages: { en: "English", ar: "Arabic" } satisfies Record<Language, string>,
  topics: { "Coastal rail": "Coastal rail", "Solar energy": "Solar energy", "Water supply": "Water supply" } satisfies Record<Source["topic"], string>,
  compared: (n: number) => `${n} sources compared`,
  reasons: Object.fromEntries(Object.values(reasons).map(reason => [reason, reason])) as Record<Reason, string>,
};

const ar: typeof en = {
  summary: "الملخص التنفيذي",
  findings: "أبرز النتائج",
  comparison: "مقارنة المصادر",
  claims: "أبرز الادعاءات",
  agreements: "نقاط الاتفاق",
  conflicts: "الروايات المتعارضة",
  timeline: "التسلسل الزمني للنشر",
  evidence: "مراجع الأدلة",
  rejected: "مراجع لم تجتز التحقق",
  gaps: "الفجوات في المعلومات",
  appendix: "ملحق المصادر",
  created: "تاريخ الإنشاء",
  sources: "المصادر",
  analysisBy: "نص الذكاء الاصطناعي من",
  synthetic: "جميع المصادر بيانات خيالية للعرض.",
  notProof: "عبارات الذكاء الاصطناعي تفسير وليست حقائق. تعني «المراجع مطابقة» أن المقاطع المستشهد بها موجودة وجرى استرجاعها لهذا التقرير، ولا تعني أنها تثبت صحة العبارة.",
  timelineNote: "رتّبه التطبيق وفق تواريخ النشر في سجلات المصادر. وهي ليست تواريخ وقوع الأحداث.",
  evidenceNote: "مقاطع أصلية منسوخة من سجلات المصادر دون تغيير.",
  status: {
    matched: "المراجع مطابقة",
    review: "راجع المراجع",
    unsupported: "لا يوجد مقطع داعم",
    unlocated: "ملاحظة من الذكاء الاصطناعي دون مقطع",
  },
  statements: "عبارات الذكاء الاصطناعي",
  quoted: "الاقتباس مطابق",
  unretrieved: "لم يُسترجع لهذا التقرير",
  unchecked: "لم يُتحقق منه",
  oneSource: "عُرضت كنقطة اتفاق، لكن الأدلة من مصدر واحد.",
  otherSource: "تستشهد بمصدر غير المصدر المدرجة تحته.",
  quote: "كلمات مقتبسة غير موجودة في المقاطع المستشهد بها:",
  limited: `أكثر من ${maxReferences} مرجعًا مختلفًا. لم يُتحقق من البقية.`,
  incomplete: "يستند هذا التقرير إلى تحليل غير مكتمل.",
  missing: {
    withheld: "حجب مرشّح المحتوى هذه المصادر عن الذكاء الاصطناعي لأن نصها يتضمن اسم أداة داخلية أو بيانات سرية:",
    unread: "لم يقرأ الذكاء الاصطناعي هذه المصادر، فلا توجد أدلة منها:",
    uncited: "لا تستشهد أي عبارة بمقطع مسترجع من هذه المصادر:",
    uncompared: "لم يقارن الذكاء الاصطناعي بين المصادر. ادعاءاته ونقاط الاتفاق والتعارض تستشهد بأقل من مصدرين.",
    wrongLanguage: "معظم نص الذكاء الاصطناعي ليس باللغة المختارة لهذا التقرير.",
  },
  outside: "أدرج الذكاء الاصطناعي أيضًا ادعاءات لمصادر خارج هذه المقارنة، وقد استُبعدت:",
  changed: "تغيّرت نسخة المكتبة من هذه المصادر بعد إنشاء التقرير. يحتفظ التقرير بالنص السابق:",
  noClaims: "لم يذكر الذكاء الاصطناعي أي ادعاء لهذا المصدر.",
  none: "لم يذكر الذكاء الاصطناعي شيئًا هنا.",
  passagesCited: "المقاطع المستشهد بها",
  published: "تاريخ النشر",
  format: "النوع",
  language: "اللغة الأصلية",
  topic: "الموضوع",
  kinds: { Article: "مقال", "Video transcript": "نص مقطع مرئي", Document: "وثيقة" },
  languages: { en: "الإنجليزية", ar: "العربية" },
  topics: { "Coastal rail": "القطار الساحلي", "Solar energy": "الطاقة الشمسية", "Water supply": "إمدادات المياه" },
  compared: n => n === 2 ? "مقارنة بين مصدرين" : `مقارنة بين ${n} مصادر`,
  reasons: {
    [reasons.syntax]: "الصيغة المطلوبة هي [ID §number] أو [ID MM:SS | Speaker].",
    [reasons.quotation]: "الاقتباس مختلف عن المقطع الأصلي.",
    [reasons.capitals]: "الاقتباس مختلف عن المقطع الأصلي في الأحرف الكبيرة.",
    [reasons.bare]: "يذكر مصدرًا دون تحديد المقطع.",
    [reasons.scope]: "المصدر غير متاح في هذا النطاق.",
    [reasons.incomplete]: "مرجع غير مكتمل.",
    [reasons.position]: "لا توجد فقرة أو بداية مقطع مطابقة.",
    [reasons.speaker]: "اسم المتحدث مفقود أو غير صحيح.",
    [reasons.fields]: "حقول غير متوقعة أو صيغة اقتباس غير صحيحة.",
  },
};

export type Labels = typeof en;
export const labels: Record<Language, Labels> = { en, ar };

export function directionOf(language: Language) {
  return language === "ar" ? "rtl" : "ltr";
}

export function longDate(value: string, language: Language) {
  // A plain date is a calendar day. Only a full timestamp depends on the reader's time zone.
  return new Date(value).toLocaleDateString(language === "ar" ? "ar-EG-u-nu-latn-ca-gregory" : "en-US", {
    day: "numeric", month: "long", year: "numeric", ...(value.includes("T") ? {} : { timeZone: "UTC" }),
  });
}
