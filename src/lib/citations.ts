import { sourceEvidence, type Passage } from "./evidence";
import type { Source } from "./source";

export type PassageTarget = { id: string; locator: string };
export type Citation =
  | { valid: false; label: string; reason: string }
  | { valid: true; label: string; source: Source; passage: Passage; target: PassageTarget;
    // Quotations near the reference, but not attached to it, that its passage lacks.
    quoted: boolean; unmatched: string[] };

export function locatorOf(passage: Passage) {
  return "paragraph" in passage ? "§" + passage.paragraph : passage.timestamp;
}

export function formatReference(id: string, passage: Passage) {
  return "[" + id + " " + locatorOf(passage) +
    ("speaker" in passage ? " | " + passage.speaker : "") + "]";
}

// Sentence punctuation may sit inside closing quotes. Everything else is exact.
function contains(text: string, quote: string) {
  const inner = quote.trim().replace(/[.,،]$/u, "");
  return inner.length > 0 && (text.includes(quote) || text.includes(inner));
}

// No search normalization, nearest timestamps or lookups outside the caller's scope.
// A match locates evidence only. It says nothing about the surrounding claim.
export function checkReference(label: string, scope: Source[], adjacent: string[] = [], nearby: string[] = []): Citation {
  const reject = (reason: string): Citation => ({ valid: false, label: label.slice(0, 90), reason });
  const syntax = "Use [ID §number] or [ID MM:SS | Speaker].";
  const altered = "Quotation differs from the original passage.";
  if (label.length > 2100) return reject(syntax);
  if (/^SL-\d{3}$/.test(label)) return reject(scope.some(row => row.id === label)
    ? "Names a source without a passage." : "Source unavailable in this scope.");
  if (!label.startsWith("[")) return reject(syntax);
  if (!label.endsWith("]")) return reject("Incomplete reference.");
  // Markdown tables require an escaped separator.
  const fields = label.slice(1, -1).replaceAll("\\|", "|").split("|").map(field => field.trim());
  const match = /^(SL-\d{3}) +(§[1-9]\d?|\d{2}:[0-5]\d)$/.exec(fields[0]);
  if (!match) return reject(syntax);
  const [, id, locator] = match;
  const source = scope.find(row => row.id === id);
  if (!source) return reject("Source unavailable in this scope.");
  const passage = sourceEvidence(source).passages.find(row => locatorOf(row) === locator);
  if (!passage) return reject("No matching paragraph or segment start.");
  const transcript = "speaker" in passage;
  if (transcript && fields[1] !== passage.speaker) return reject("Missing or incorrect speaker.");
  const rest = fields.slice(transcript ? 2 : 1);
  if (rest.length) {
    const quoted = /^"([^"\r\n]+)"$/.exec(rest[0]);
    if (!quoted || rest.length !== 1) return reject("Unexpected fields or quotation format.");
    if (!quoted[1].trim() || !passage.text.includes(quoted[1])) return reject(altered);
  }
  if (adjacent.some(quote => !contains(passage.text, quote))) return reject(altered);
  const unmatched = nearby.filter(quote => !contains(passage.text, quote));
  return {
    valid: true, label, source, passage, target: { id, locator }, unmatched,
    quoted: rest.length + adjacent.length + nearby.length > unmatched.length,
  };
}

// Longer spans cannot match a passage, which has at most 1,000 characters.
const quotation = `(?:"([^"\\n]{0,1100})"|“([^“”\\n]{0,1100})”|«([^«»\\n]{0,1100})»)`;
const closing = new RegExp(quotation + "[.,،]?\\s*$", "u");
const opening = new RegExp("^\\s*" + quotation, "u");
const only = new RegExp("^\\s*" + quotation + "[.,،]?\\s*$", "u");
const quotedText = (match: RegExpMatchArray) => match[1] ?? match[2] ?? match[3];

// Room for every passage of a six-source comparison, cited with and without a quotation.
const maxReferences = 64;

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
    const nearby = [...line.matchAll(new RegExp(quotation, "gu"))].map(quotedText).filter(text => text.trim());
    const key = JSON.stringify([label, quotes, nearby]);
    if (seen.has(key)) continue;
    if (seen.size >= maxReferences) return { references, limited: true };
    seen.add(key);
    references.push(checkReference(label, scope, quotes, nearby));
  }
  return { references, limited: false };
}
