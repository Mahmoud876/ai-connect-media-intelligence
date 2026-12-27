import { z } from "zod";
import type { Source } from "../../src/lib/source";
import rows from "../claims.json";
import { passageOf } from "./dataset";
import { supports, type Support } from "./schema";
import { flat, mentions, withoutReferences } from "./text";

// An experiment, not a part of the application. Each check looks for one kind of mismatch between a statement
// and the passages it cites, without a model. A check can point at a problem. Silence proves nothing.
export type Item = { text: string; cites: string[]; topic?: string };
export type Flag = { check: "number" | "speaker" | "outlet" | "time" | "passage" | "cause" | "question"; detail: string };

export const claims = z.array(z.strictObject({
  id: z.string().regex(/^claim-\d{2}$/), language: z.enum(["en", "ar"]), text: z.string().min(1),
  cites: z.array(z.string()).min(1), label: z.enum(supports), error: z.string().optional(),
  // Taken from a documented live failure. The others are written to test one kind of error.
  live: z.boolean().default(false),
})).parse(rows);

const small = ["three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen",
  "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const tens = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const digits = ["one", "two", ...small.slice(0, 7)];
const english = `(?:${tens.join("|")})(?:[- ](?:${digits.join("|")}))?|${small.join("|")}`;
// After normalization: ة is ه, أ is ا.
const arabicUnits: [string, number][] = [["ثلاث", 3], ["اربع", 4], ["خمس", 5], ["ست", 6], ["سبع", 7], ["ثمان", 8], ["تسع", 9]];
const arabicTens: [string, number][] = [["عشر", 20], ["ثلاث", 30], ["اربع", 40], ["خمس", 50], ["ست", 60], ["سبع", 70], ["ثمان", 80], ["تسع", 90]];
const unit = `(?:${arabicUnits.map(([word]) => word).join("|")})(?:ي|يه|ه)?`;
const arabic = `(?:احد|احدى|اثنا|اثني|اثنتا|اثنتي|${unit}) عشره?|(?:${arabicTens.map(([word]) => word).join("|")})(?:ون|ين)|${unit}|عشره?`;
const number = new RegExp(
  `(?<![\\p{L}\\p{N}:.])\\d+(?:\\.\\d+)?(?![\\p{L}\\p{N}:]|\\.\\d)|(?<![\\p{L}])(?:${english})(?![\\p{L}])|(?<!\\p{L})[وف]?[بكل]?(?:ال)?(${arabic})(?!\\p{L})`, "gu");

function valueOf(word: string, arabicWord?: string) {
  if (/^\d/.test(word)) return Number(word);
  if (!arabicWord) {
    const [first, second] = word.split(/[- ]/);
    return tens.includes(first) ? (tens.indexOf(first) + 2) * 10 + (second ? digits.indexOf(second) + 1 : 0) : small.indexOf(first) + 3;
  }
  const [first, second] = arabicWord.split(" ");
  const base = arabicUnits.find(([start]) => first.startsWith(start))?.[1];
  if (second) return first.startsWith("اثن") ? 12 : first.startsWith("احد") ? 11 : 10 + base!;
  if (/(?:ون|ين)$/.test(first)) return arabicTens.find(([start]) => first.startsWith(start))![1];
  return first.startsWith("عشر") ? 10 : base!;
}

export function numbersIn(text: string) {
  return [...flat(withoutReferences(text)).replace(/\bsl-\d{3}\b/g, " ").matchAll(number)].map(hit => valueOf(hit[0], hit[1]));
}

// Spellings of names the library has in one script only. Vocabulary, no facts about any source.
export const speakers = [
  ["Nadia Saleh", "نادية صالح"], ["Omar Aziz", "عمر عزيز"], ["Lina Farid", "لينا فريد"], ["Sami Nour", "سامي نور"],
  ["هالة عمر", "Hala Omar"], ["سليم عادل", "Salim Adel", "Saleem Adel", "Selim Adel"], ["ريم حسن", "Reem Hassan"],
  ["مازن علي", "Mazen Ali", "Mazin Ali"], ["Tala Amin", "تالا أمين"], ["Ziad Nabil", "زياد نبيل"],
];
export const outlets = [
  ["The Meridian", "ذا ميريديان"], ["Bayline TV", "بايلاين تي في"], ["Harbor Dispatch", "هاربور ديسباتش"], ["Civic Wire", "سيفيك واير"],
  ["Grid Review", "غريد ريفيو"], ["Field Notes", "فيلد نوتس"], ["Utilities Lab", "يوتيليتيز لاب"], ["Valley Ledger", "فالي ليدجر"],
  ["أخبار المرسى", "Al-Marsa News", "Marsa News"], ["مرصد الخليج", "Gulf Observatory"], ["صوت الوادي", "Voice of the Valley"], ["قناة الأفق", "Horizon Channel"],
];
const times = [
  ["opening day", "first day", "first operating day", "يوم الافتتاح", "اليوم الأول"],
  ["noon", "ظهر"], ["midnight", "منتصف الليل"],
  ["Monday", "الاثنين"], ["Tuesday", "الثلاثاء"], ["Wednesday", "الأربعاء"], ["Thursday", "الخميس"], ["Friday", "الجمعة"], ["Saturday", "السبت"], ["Sunday", "الأحد"],
];
const negative = /\b(?:not|no|never|neither|nor|without|cannot|\w+n't)\b|(?<!\p{L})[وف]?(?:لا|لم|لن|ليس|ليست|دون)(?!\p{L})/u;
const causal = /\b(?:caused?|causes|causing|because|due to|led to|explains?|resulted in)\b|(?<!\p{L})[وف]?(?:بسبب|ادت|ادى|تسبب|تسببت|نتيجه)(?!\p{L})/u;
const reasoned = /\b(?:because|so|therefore)\b|لذلك|بسبب|لان/u;
const attributed = /\b(?:credit\w*|attribut\w*|sa(?:ys|id)|claim\w*|reports?|reported|according|statement)\b|(?<!\p{L})(?:نسب|ينسب|تنسب|قال|قالت|يقول|تقول|بحسب|وفق|وفقا)(?!\p{L})/u;
const asking = /\b(?:ask\w*|question\w*|whether|unclear|uncertain)\b|سال|سؤال|يتساءل|تساءل|هل|ما اذا/u;
const common = new Set(("that this with from have were their they them there which while would could into than then also each only some says said told "
  + "state states stated source sources report reports reported statement account accounts article does both what when where "
  + "التي الذي هذه هذا ذلك على الى عند بعد قبل المصدر المصادر قالت يقول تقول بحسب").split(" "));

const has = (text: string, names: string[]) => names.some(name => mentions(text, name));
const wordsOf = (text: string) => new Set((flat(withoutReferences(text)).match(/\p{L}{4,}/gu) ?? [])
  .map(word => word.replace(/^(?:[وف]?[بكل]?ال)/, "").replace(/(?<=[a-z]{3})s$/, "")).filter(word => word.length > 3 && !common.has(word)));

export function inspect({ text, cites, topic }: Item, sources: Source[]): Flag[] {
  const flags: Flag[] = [];
  const cited = cites.flatMap(locator => {
    const passage = passageOf(locator, sources);
    const source = sources.find(row => row.id === locator.slice(0, 6));
    return passage && source ? [{ source, passage, locator }] : [];
  });
  if (!cited.length) return flags;
  const own = flat(withoutReferences(text));
  const evidence = cited.map(row => row.passage.text).join("\n");

  // One and two are often grammar, and a count of sources is not a claim from one of them.
  const known = new Set(numbersIn(evidence));
  const counted = own.replace(/\S+ (?:sources|accounts|outlets|reports)\b|المصادر \S+|\S+ مصادر/gu, " ");
  for (const value of new Set(numbersIn(counted))) if (value > 2 && !known.has(value)) flags.push({ check: "number", detail: String(value) });

  for (const names of speakers) {
    if (has(own, names) && !cited.some(({ passage }) => "speaker" in passage && names.includes(passage.speaker)) && !has(evidence, names)) {
      flags.push({ check: "speaker", detail: names[0] });
    }
  }
  // Saying that an outlet does not mention something needs no passage from it.
  const claimsMade = own.split(/[.;؛،,]\s+/).filter(clause => !negative.test(clause));
  for (const names of outlets) {
    if (claimsMade.some(clause => has(clause, names)) && !cited.some(({ source }) => names.includes(source.publisher))) {
      flags.push({ check: "outlet", detail: names[0] });
    }
  }
  const ids = [...new Set(cited.map(row => row.source.id))];
  for (const names of times) {
    if (!has(own + "\n" + (topic ?? ""), names)) continue;
    const silent = ids.filter(id => !has(cited.filter(row => row.source.id === id).map(row => row.passage.text).join("\n"), names));
    if (silent.length) flags.push({ check: "time", detail: names[0] + " is not in the cited passages of " + silent.join(", ") });
  }
  const missing = [...wordsOf(text)].filter(word => !wordsOf(evidence).has(word));
  for (const { source } of cited.filter((row, i) => cited.findIndex(other => other.source.id === row.source.id) === i)) {
    const rest = "segments" in source ? source.segments.map(row => ({ at: row.at, text: row.text }))
      : source.paragraphs.map((value, i) => ({ at: "§" + (i + 1), text: value }));
    const better = rest.find(row => !cites.includes(source.id + " " + row.at) && missing.filter(word => wordsOf(row.text).has(word)).length >= 2);
    if (better) flags.push({ check: "passage", detail: `${source.id} ${better.at} shares words that no cited passage has` });
  }
  if (causal.test(own) && !attributed.test(own) && !negative.test(own) && !reasoned.test(flat(evidence))) flags.push({ check: "cause", detail: "causal wording" });
  if (cited.every(({ passage }) => /[?؟]\s*$/.test(passage.text)) && !asking.test(own)) flags.push({ check: "question", detail: "only a question is cited" });
  return flags;
}

// Which check looks for which kind of error. A flag for another reason is luck and helps no reader.
const looksFor: Record<string, Flag["check"][]> = {
  number: ["number"], date: ["number", "time"], detail: ["number"], attribution: ["speaker", "outlet"], "opening day": ["time"], "event timing": ["time"],
  "wrong passage": ["passage"], causal: ["cause"], "question as fact": ["question"], "overstated agreement": ["outlet", "number"],
};

export type Labeled = Item & { label: Support; error?: string };
export function evaluateChecks(items: Labeled[], sources: Source[]) {
  const seen = items.map(item => ({ item, flags: inspect(item, sources), wrong: item.label !== "supported" }));
  const errors = new Map<string, { caught: number; total: number }>();
  const checks = new Map<string, { hits: number; falseAlarms: number }>();
  for (const { item, flags, wrong } of seen) {
    if (wrong) {
      const row = errors.get(item.error ?? "other") ?? { caught: 0, total: 0 };
      errors.set(item.error ?? "other", { caught: row.caught + (flags.length ? 1 : 0), total: row.total + 1 });
    }
    for (const check of new Set(flags.map(flag => flag.check))) {
      const row = checks.get(check) ?? { hits: 0, falseAlarms: 0 };
      checks.set(check, wrong ? { ...row, hits: row.hits + 1 } : { ...row, falseAlarms: row.falseAlarms + 1 });
    }
  }
  const sorted = <T>(map: Map<string, T>) => [...map].sort(([a], [b]) => a.localeCompare(b));
  return {
    wrong: seen.filter(row => row.wrong).length, right: seen.filter(row => !row.wrong).length,
    caught: seen.filter(row => row.wrong && row.flags.length).length,
    fitting: seen.filter(row => row.wrong && row.flags.some(flag => looksFor[row.item.error ?? ""]?.includes(flag.check))).length,
    falseAlarms: seen.filter(row => !row.wrong && row.flags.length).length,
    byError: sorted(errors), byCheck: sorted(checks), rows: seen,
  };
}
