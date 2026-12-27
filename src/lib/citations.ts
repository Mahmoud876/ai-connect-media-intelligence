import { sourceEvidence, type Passage } from "./evidence";
import type { Source } from "./source";

export type PassageTarget = { id: string; locator: string };
export type Citation =
  | { valid: false; label: string; reason: string }
  | { valid: true; label: string; source: Source; passage: Passage; target: PassageTarget;
    // Quotations near the reference, but not attached to it, that its passage lacks.
    quoted: boolean; unmatched: string[] };

export const reasons = {
  syntax: "Use [ID §number] or [ID MM:SS | Speaker].",
  quotation: "Quotation differs from the original passage.",
  capitals: "Quotation differs from the original passage in capital letters.",
  bare: "Names a source without a passage.",
  scope: "Source unavailable in this scope.",
  incomplete: "Incomplete reference.",
  position: "No matching paragraph or segment start.",
  speaker: "Missing or incorrect speaker.",
  fields: "Unexpected fields or quotation format.",
} as const;

export function locatorOf(passage: Passage) {
  return "paragraph" in passage ? "§" + passage.paragraph : passage.timestamp;
}

export function formatReference(id: string, passage: Passage) {
  return "[" + id + " " + locatorOf(passage) +
    ("speaker" in passage ? " | " + passage.speaker : "") + "]";
}

// Sentence punctuation may sit inside closing quotes. Everything else is exact.
export function contains(text: string, quote: string) {
  const inner = quote.trim().replace(/[.,،]$/u, "");
  return inner.length > 0 && (text.includes(quote) || text.includes(inner));
}

// The exact comparison decides. This only tells the reader how small the difference is.
function difference(text: string, quotes: string[]) {
  return quotes.every(quote => contains(text.toLowerCase(), quote.toLowerCase())) ? reasons.capitals : reasons.quotation;
}

// No search normalization, nearest timestamps or lookups outside the caller's scope.
// A match locates evidence only. It says nothing about the surrounding claim.
export function checkReference(label: string, scope: Source[], adjacent: string[] = [], nearby: string[] = []): Citation {
  const reject = (reason: string): Citation => ({ valid: false, label: label.slice(0, 90), reason });
  if (label.length > 2100) return reject(reasons.syntax);
  const bare = /^(?:(SL-\d{3})|\[\s*(SL-\d{3})\s*\])$/.exec(label);
  if (bare) return reject(scope.some(row => row.id === (bare[1] ?? bare[2])) ? reasons.bare : reasons.scope);
  if (!label.startsWith("[")) return reject(reasons.syntax);
  if (!label.endsWith("]")) return reject(reasons.incomplete);
  // Markdown tables require an escaped separator.
  const fields = label.slice(1, -1).replaceAll("\\|", "|").split("|").map(field => field.trim());
  const match = /^(SL-\d{3}) +(§[1-9]\d?|\d{2}:[0-5]\d)$/.exec(fields[0]);
  if (!match) return reject(reasons.syntax);
  const [, id, locator] = match;
  const source = scope.find(row => row.id === id);
  if (!source) return reject(reasons.scope);
  const passage = sourceEvidence(source).passages.find(row => locatorOf(row) === locator);
  if (!passage) return reject(reasons.position);
  const transcript = "speaker" in passage;
  if (transcript && fields[1] !== passage.speaker) return reject(reasons.speaker);
  const rest = fields.slice(transcript ? 2 : 1);
  if (rest.length) {
    const quoted = /^"([^"\r\n]+)"$/.exec(rest[0]);
    if (!quoted || rest.length !== 1) return reject(reasons.fields);
    if (!contains(passage.text, quoted[1])) return reject(difference(passage.text, [quoted[1]]));
  }
  // The cited record's own title or publisher, given whole, names the source. It is not a quotation from the passage.
  const spoken = (quotes: string[]) => quotes.filter(quote =>
    ![source.title, source.publisher].some(name => [name, name + ".", name + ",", name + "،"].includes(quote.trim())));
  const beside = spoken(adjacent);
  const around = spoken(nearby);
  if (beside.some(quote => !contains(passage.text, quote))) return reject(difference(passage.text, beside));
  const unmatched = around.filter(quote => !contains(passage.text, quote));
  return {
    valid: true, label, source, passage, target: { id, locator }, unmatched,
    quoted: rest.length + beside.length + around.length > unmatched.length,
  };
}

// One entry per passage. A citation that carries a warning keeps its own entry.
export function mergeReferences(references: Citation[]) {
  const clean = new Map<string, number>();
  const merged: Citation[] = [];
  for (const row of references) {
    const key = row.valid && !row.unmatched.length ? row.target.id + " " + row.target.locator : null;
    const known = key === null ? undefined : clean.get(key);
    if (known === undefined) {
      if (key !== null) clean.set(key, merged.length);
      merged.push(row);
    } else if (row.valid && row.quoted) merged[known] = row;
  }
  return merged;
}

// Longer spans cannot match a passage, which has at most 1,000 characters.
const quotation = `(?:"([^"\\n]{0,1100})"|“([^“”\\n]{0,1100})”|«([^«»\\n]{0,1100})»)`;
const closing = new RegExp(quotation + "[.,،]?\\s*$", "u");
const opening = new RegExp("^\\s*" + quotation, "u");
const only = new RegExp("^\\s*" + quotation + "[.,،]?\\s*$", "u");
const quotedText = (match: RegExpMatchArray) => match[1] ?? match[2] ?? match[3];
export function quotesIn(text: string) {
  return [...text.matchAll(new RegExp(quotation, "gu"))].map(quotedText).filter(quote => quote.trim());
}

// Room for every passage of a six-source comparison, cited with and without a quotation.
export const maxReferences = 64;

// Real IDs, lookalike hyphens or digits and unclosed brackets. Never skip one silently.
const mention = /\[\s*SL[^\[\]\n]*\]?|\bSL(?:[\p{Pd}\u2212]\p{Nd}+|\s?\p{Nd}{2,})/giu;

export function checkAnswer(answer: string, scope: Source[]) {
  const references: Citation[] = [];
  const seen = new Set<string>();
  // Do not silently accept an unchecked tail or half of a long reference.
  if (answer.length > 32000) return { references, limited: true };
  const matches = [...answer.matchAll(mention)];
  let from = 0;
  for (const [i, match] of matches.entries()) {
    const label = match[0];
    const before = answer.slice(from, match.index);
    from = match.index + label.length;
    const after = answer.slice(from, matches[i + 1]?.index);
    const last = i === matches.length - 1;
    // A quotation directly next to a reference must match. One standing alone
    // between two references belongs to the second.
    const left = closing.exec(before);
    const right = last || !only.test(after) ? opening.exec(after) : null;
    if (right) from += right[0].length;
    // Attribution often separates a quotation from its reference. Check the rest of
    // the line too, but only warn, since a title or term can also be quoted there.
    const start = left ? before.slice(0, left.index) : before;
    const tail = answer.slice(from, matches[i + 1]?.index);
    const line = start.split("\n").at(-1) + "\n" + (last || tail.includes("\n") ? tail.split("\n")[0] : "");
    const quotes = [left, right].flatMap(hit => hit ? [quotedText(hit)] : []);
    const nearby = quotesIn(line);
    const key = JSON.stringify([label, quotes, nearby]);
    if (seen.has(key)) continue;
    if (seen.size >= maxReferences) return { references, limited: true };
    seen.add(key);
    references.push(checkReference(label, scope, quotes, nearby));
  }
  return { references, limited: false };
}
