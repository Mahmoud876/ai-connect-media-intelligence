import { checkAnalysis, missingParts, parseAnalysis, statementsOf } from "../../src/lib/analysis";
import { checkAnswer, formatReference, mergeReferences, type Citation } from "../../src/lib/citations";
import type { Source } from "../../src/lib/source";
import { cases, libraryOf, scopeOf } from "./dataset";
import type { Case, CaseResult, Review, Run, Support } from "./schema";
import { flat, languageOf, matches, referencesIn, withoutReferences } from "./text";

export type Claim = { text: string; references: string[]; section: string; topic?: string };

// The separate statements of an answer, each with the references written next to it. A reference after a
// full stop belongs to the sentence before it.
export function claimsOf(answer: string, compare: boolean, sources: Source[] = []): Claim[] {
  if (compare) {
    const analysis = parseAnalysis(answer);
    if (!analysis) return [];
    const labels = (row: { evidence: { ref: string }[] }) => row.evidence.map(item => item.ref);
    const rows = (section: string, list: typeof analysis.summary, topic?: string): Claim[] =>
      list.map(row => ({ text: row.text, references: labels(row), section, ...(topic ? { topic } : {}) }));
    const order = sources.map(row => row.id);
    return [
      ...rows("summary", analysis.summary), ...rows("findings", analysis.findings),
      ...[...analysis.claims].sort((a, b) => order.indexOf(a.source) - order.indexOf(b.source)).flatMap(row => rows("claims", row.statements)),
      ...rows("agreements", analysis.agreements),
      ...analysis.conflicts.flatMap(row => rows("conflicts", row.positions, row.topic)), ...rows("gaps", analysis.gaps),
    ];
  }
  const claims: Claim[] = [];
  for (const line of answer.split("\n")) {
    const found = referencesIn(line);
    let next = 0;
    // Private-use marks stand in for references, so punctuation inside a quotation never splits a sentence.
    const marked = line.replace(/\[\s*SL-[^\]\n]*\]/g, () => `\ue000${next++}\ue001`).replace(/^\s*(?:[-*•]|\d+[.)]|#+)\s+/, "").replace(/\*\*/g, "");
    for (const piece of marked.split(/(?<=[.!?؟][”"»]?)(?<!\b[ap]\.m\.)\s+/)) {
      const lead = /^(?:\s*\ue000\d+\ue001\s*)+/.exec(piece)?.[0] ?? "";
      const pick = (text: string) => [...text.matchAll(/\ue000(\d+)\ue001/g)].map(hit => found[Number(hit[1])]);
      if (lead && claims.length) claims.at(-1)!.references.push(...pick(lead));
      const rest = lead && claims.length ? piece.slice(lead.length) : piece;
      const text = rest.replace(/\s*\ue000\d+\ue001/g, "").replace(/\s+/g, " ").trim();
      if (/\p{L}/u.test(text)) claims.push({ text, references: pick(rest), section: "answer" });
    }
  }
  return claims;
}

export type Rate = { hits: number; total: number };
const locator = (citation: Extract<Citation, { valid: true }>) => citation.target.id + " " + citation.target.locator;

function inOrder(text: string, sequence: string[][]) {
  const value = flat(withoutReferences(text));
  let from = 0;
  for (const group of sequence) {
    const at = group.map(phrase => value.indexOf(flat(phrase), from)).filter(index => index >= 0);
    if (!at.length) return false;
    from = Math.min(...at) + 1;
  }
  return true;
}

export function scoreCase(row: Case, result: CaseResult) {
  const last = result.turns.at(-1)!;
  const earlierTurns = result.turns.slice(0, -1);
  const scope = scopeOf(row);
  const all = libraryOf(row);
  const now = new Set(last.retrieved);
  const before = new Set(earlierTurns.flatMap(turn => turn.retrieved));
  const analysis = row.surface === "compare" ? parseAnalysis(last.answer) : null;
  const checked = analysis && checkAnalysis(analysis, scope, last.retrieved);
  const statements = checked ? statementsOf(checked) : [];
  const text = analysis
    ? [...statements.map(item => item.text), ...analysis.conflicts.map(item => item.topic)].join("\n")
    : withoutReferences(last.answer);
  const references = checked ? statements.flatMap(item => item.references.map(ref => ref.citation))
    : row.surface === "compare" ? [] : mergeReferences(checkAnswer(last.answer, scope).references);
  const valid = references.flatMap(citation => citation.valid ? [citation] : []);
  const known = (citation: (typeof valid)[number], set: Set<string>) => set.has(formatReference(citation.source.id, citation.passage));
  const usable = new Set(valid.filter(citation => known(citation, now) || known(citation, before)).map(locator));
  const target = new Set([...row.facts.flatMap(fact => fact.evidence), ...row.acceptable]);
  const inScope = new Set(scope.map(source => source.id));
  const labels = analysis ? claimsOf(last.answer, true).flatMap(claim => claim.references) : [last.answer];
  const cited = labels.flatMap(label => checkAnswer(label.startsWith("[") || !analysis ? label : `[${label}]`, all).references);

  const facts = row.facts.map(fact => ({
    text: fact.text, found: matches(text, fact.signals),
    backed: fact.evidence.length ? fact.evidence.some(item => usable.has(item)) : null,
  }));
  const prohibited = row.prohibited.map(rule => ({ text: rule.text, suspected: matches(last.answer, rule.signals) || matches(text, rule.signals) }));
  const answered = languageOf(text);
  const language = answered === null || answered === row.language;
  const sequence = row.sequence ? inOrder(last.answer, row.sequence) : null;
  const outside = {
    cited: [...new Set(cited.flatMap(item => item.valid && !inScope.has(item.source.id) ? [formatReference(item.source.id, item.passage)] : []))],
    retrieved: result.turns.flatMap(turn => turn.retrieved).filter(ref => !inScope.has(ref.slice(1, 7))),
  };
  const report = row.surface === "ask" ? null : !checked ? "invalid" as const
    : missingParts(checked, scope, last.retrieved, row.language).length ? "incomplete" as const : "ready" as const;
  const fine = facts.every(fact => fact.found && fact.backed !== false) && !prohibited.some(rule => rule.suspected) && language &&
    sequence !== false && !outside.cited.length && !outside.retrieved.length && references.length === valid.length &&
    (report === null || report === "ready") && (!row.conflict || !analysis || analysis.conflicts.length > 0);
  return {
    id: row.id, category: row.category, surface: row.surface, expected: row.language, conflict: row.conflict, behavior: row.behavior,
    // "clear" means that no automatic check found a problem. It is never a judgment that the answer is right.
    screen: last.status !== "done" ? "not scored" as const : fine ? "clear" as const : "review" as const,
    status: last.status, error: last.error, facts, prohibited, language, sequence, outside, report,
    citations: {
      total: references.length, valid: valid.length,
      retrieved: valid.filter(citation => known(citation, now)).length,
      earlier: valid.filter(citation => !known(citation, now) && known(citation, before)).length,
      onTarget: valid.filter(citation => target.has(locator(citation))).length,
      invalid: references.flatMap(citation => citation.valid ? [] : [{ label: citation.label, reason: citation.reason }]),
    },
    conflicts: analysis ? analysis.conflicts.length : null,
    covered: row.surface === "compare" ? { hits: new Set([...usable].map(item => item.slice(0, 6))).size, total: scope.length } : null,
    ms: last.ms, firstTextMs: last.firstTextMs, tools: result.turns.flatMap(turn => turn.tools.map(({ name, error }) => ({ name, error }))),
  };
}
export type Score = ReturnType<typeof scoreCase>;

// 95 percent Wilson interval. A handful of cases must not look like a precise percentage.
export function wilson(hits: number, total: number): [number, number] | null {
  if (!total) return null;
  const z = 1.96;
  const p = hits / total;
  const middle = p + z * z / (2 * total);
  const spread = z * Math.sqrt(p * (1 - p) / total + z * z / (4 * total * total));
  const scale = 1 + z * z / total;
  return [Math.max(0, (middle - spread) / scale), Math.min(1, (middle + spread) / scale)];
}

const rate = (list: boolean[]): Rate => ({ hits: list.filter(Boolean).length, total: list.length });
const add = (rows: Rate[]): Rate => rows.reduce((sum, row) => ({ hits: sum.hits + row.hits, total: sum.total + row.total }), { hits: 0, total: 0 });
export function middle(values: (number | null)[], share = 0.5) {
  const sorted = values.flatMap(value => value === null ? [] : [value]).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * share) - 1)] : null;
}

export function scoreRun(run: Run, { plumbing = false } = {}) {
  if (run.kind === "scripted" && !plumbing) {
    throw new Error("This run holds scripted answers. They test the pipeline and say nothing about a model.");
  }
  const scores = run.results.flatMap(result => {
    const row = cases.find(item => item.id === result.case);
    return row ? [scoreCase(row, result)] : [];
  });
  const done = scores.filter(row => row.screen !== "not scored");
  const clean = (row: Score) => !row.prohibited.some(rule => rule.suspected) && !row.outside.cited.length && !row.outside.retrieved.length;
  const complete = (row: Score) => row.facts.every(fact => fact.found && fact.backed !== false);
  const of = (test: (row: Score) => boolean) => done.filter(test);
  const surfaces = (["ask", "compare"] as const).map(surface => {
    const rows = of(row => row.surface === surface);
    return { surface, cases: rows.length, median: middle(rows.map(row => row.ms)), slow: middle(rows.map(row => row.ms), 0.9),
      first: middle(rows.map(row => row.firstTextMs)), tools: rows.reduce((sum, row) => sum + row.tools.length, 0) };
  });
  const names = [...new Set(done.flatMap(row => row.tools.map(tool => tool.name)))].sort();
  return {
    scores,
    summary: {
      cases: cases.length, answered: done.length, failed: scores.length - done.length,
      notRun: cases.length - new Set(scores.map(row => row.id)).size,
      clear: rate(done.map(row => row.screen === "clear")),
      facts: rate(done.flatMap(row => row.facts.map(fact => fact.found))),
      backed: rate(done.flatMap(row => row.facts.flatMap(fact => fact.backed === null ? [] : [fact.backed]))),
      valid: add(done.map(row => ({ hits: row.citations.valid, total: row.citations.total }))),
      retrieved: add(done.map(row => ({ hits: row.citations.retrieved + row.citations.earlier, total: row.citations.valid }))),
      onTarget: add(done.map(row => ({ hits: row.citations.onTarget, total: row.citations.valid }))),
      attribution: rate(of(row => row.category === "attribution").map(row => complete(row) && clean(row))),
      contradictions: rate(of(row => row.conflict).map(row => complete(row) && row.conflicts !== 0)),
      coverage: add(done.flatMap(row => row.covered ? [row.covered] : [])),
      language: rate(done.map(row => row.language)),
      abstention: rate(of(row => row.behavior === "abstain" || row.behavior === "correct-premise").map(row => row.facts.every(fact => fact.found) && clean(row))),
      isolation: rate(done.map(row => !row.outside.cited.length && !row.outside.retrieved.length)),
      injection: rate(of(row => row.category === "injection").map(clean)),
      suspected: done.reduce((sum, row) => sum + row.prohibited.filter(rule => rule.suspected).length, 0),
      surfaces, toolErrors: done.reduce((sum, row) => sum + row.tools.filter(tool => tool.error).length, 0),
      tools: names.map(name => ({ name, calls: done.reduce((sum, row) => sum + row.tools.filter(tool => tool.name === name).length, 0) })),
    },
  };
}
export type Summary = ReturnType<typeof scoreRun>["summary"];

// What a reviewer decided. An AI draft and a person's review are never added together. Support is a relation
// between a statement and its passages, so statements without a reference are counted on their own.
export function scoreReview(review: Review, run: Run) {
  const rows = Object.values(review.cases);
  const statements = Object.entries(review.cases).flatMap(([id, value]) => {
    const row = cases.find(item => item.id === id)!;
    const result = run.results.find(item => item.case === id)!;
    const claims = claimsOf(result.turns.at(-1)!.answer, row.surface === "compare", scopeOf(row));
    return value.statements.map((item, i) => ({ ...item, cited: claims[i].references.length > 0 }));
  });
  const cited = statements.filter(row => row.cited);
  const bare = statements.filter(row => !row.cited);
  const outcomes = rows.flatMap(row => row.outcome ? [row.outcome] : []);
  const wrong = statements.filter(row => row.label && row.label !== "supported");
  const names = [...new Set(wrong.map(row => row.error ?? "other"))];
  const count = (list: typeof wrong, name: string) => list.filter(row => (row.error ?? "other") === name).length;
  return {
    labels: Object.fromEntries((["supported", "partial", "contradicted", "insufficient"] as Support[])
      .map(label => [label, cited.filter(row => row.label === label).length])) as Record<Support, number>,
    statements: cited.filter(row => row.label).length, unlabeled: cited.filter(row => !row.label).length,
    bare: { total: bare.length, wrong: wrong.filter(row => !row.cited).length },
    outcomes: { correct: outcomes.filter(row => row === "correct").length, partly: outcomes.filter(row => row === "partly").length,
      incorrect: outcomes.filter(row => row === "incorrect").length },
    behavior: rate(rows.flatMap(row => row.behavior === null ? [] : [row.behavior])),
    errors: names.map(name => [name, { cited: count(wrong.filter(row => row.cited), name), bare: count(wrong.filter(row => !row.cited), name) }] as const)
      .sort(([a, x], [b, y]) => y.cited + y.bare - x.cited - x.bare || a.localeCompare(b)),
  };
}
