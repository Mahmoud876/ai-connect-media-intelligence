import { normalize } from "../../src/lib/entities";

// Spelling differences that do not change a meaning: digits, diacritics, apostrophes, thousands separators.
export function flat(text: string) {
  return normalize(text.replace(/[’‘ʼ]/g, "'")).replace(/(?<!\d)(\d{1,3})[,\u066c](?=\d{3}(?!\d))/g, "$1");
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Whole words in Latin script. Arabic attaches conjunctions, prepositions and the article to the next word,
// and longer words may carry an ending. A short word such as ست must not match inside استقبلت.
export function mentions(text: string, phrase: string) {
  const wanted = flat(phrase);
  const arabicStart = /^\p{Script=Arabic}/u.test(wanted);
  const arabicEnd = /\p{Script=Arabic}$/u.test(wanted);
  const before = arabicStart ? "(?<!\\p{L})(?:[وف]?[بكل]?(?:ال)?|[وف]?لل)" : "(?<![\\p{L}\\p{N}])";
  const after = !arabicEnd ? "(?![\\p{L}\\p{N}])" : wanted.replace(/^ال/, "").length <= 3 ? "ه?(?!\\p{L})" : "";
  return new RegExp(before + escape(wanted) + after, "u").test(flat(text));
}

export const matches = (text: string, signals: string[][]) => signals.every(group => group.some(phrase => mentions(text, phrase)));

const reference = /\[\s*SL-[^\]\n]*\]/g;
export const withoutReferences = (text: string) => text.replace(reference, " ");
export const referencesIn = (text: string) => text.match(reference) ?? [];

const withoutIds = (text: string) => withoutReferences(text).replace(/\bSL-\d{3}\b/g, " ");
// Spaces, punctuation and references alone tell a reader nothing.
export const hasContent = (text: string) => /[\p{L}\p{N}]/u.test(withoutIds(text));

const quoted = /"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/g;
// The language of the answer itself, or null if it has no words of its own. Quotations and citations stay in the
// language of their source. Only letters count: Unicode assigns the signs ٪ and ۔ to the Arabic script.
export function languageOf(text: string) {
  const own = withoutIds(text).replace(quoted, " ");
  const arabic = own.match(/(?=\p{L})\p{Script=Arabic}/gu)?.length ?? 0;
  const latin = own.match(/(?=\p{L})\p{Script=Latin}/gu)?.length ?? 0;
  return arabic + latin === 0 ? null : arabic > latin ? "ar" as const : "en" as const;
}
