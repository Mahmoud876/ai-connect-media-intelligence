import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { checkAnswer, checkReference, locatorOf } from "../../src/lib/citations";
import { sourceEvidence } from "../../src/lib/evidence";
import { cases, passageOf, scopeOf } from "./dataset";
import { behaviors, outcomes, reviewSchema, runId, supports, type Case, type Review, type Run, type Support } from "./schema";
import { claimsOf, usableAnswer, wilson } from "./score";

type Language = Case["language"];
type Shown = { ref: string; problem?: string; id: string; locator: string; title: string; publisher: string; date: string; language: Language; text: string; speaker?: string };
export type Passage = Shown | { ref: string; problem: string };
export type Statement = { case: string; index: number; language: Language; cited: boolean; text: string; section: string; topic?: string; passages: Passage[] };

const caseOf = (id: string) => cases.find(row => row.id === id)!;
const answered = (run: Run) => run.results.filter(result => cases.some(row => row.id === result.case) && result.turns.at(-1)!.status === "done");
const answerOf = (run: Run, id: string) => answered(run).find(result => result.case === id)?.turns.at(-1)?.answer;

// An empty form for a reviewer: every statement of every answer, in order, with nothing decided.
export function reviewForm(run: Run, reviewer: Review["reviewer"]): Review {
  return {
    run: run.id, reviewer,
    cases: Object.fromEntries(answered(run).map(({ case: id }) => [id, {
      outcome: null, behavior: null,
      statements: claims(run, id).map(({ text }) => ({ text, label: null })),
    }])),
  };
}

function claims(run: Run, id: string) {
  const row = caseOf(id);
  return claimsOf(answerOf(run, id)!, row.surface === "compare", scopeOf(row));
}

// The passage as it stands in the source, whatever the answer quoted from it.
function passagesOf(references: string[], row: Case): Passage[] {
  const scope = scopeOf(row);
  return references.flatMap(ref => {
    const label = ref.startsWith("[") ? ref : `[${ref}]`;
    const found = checkAnswer(label, scope).references;
    return (found.length ? found : [checkReference(label, scope)]).map((citation): Passage => {
      const locator = /SL-\d{3} (§\d+|\d{2}:\d{2})/.exec(citation.label)?.[0] ?? "";
      const passage = passageOf(locator, scope);
      const source = scope.find(item => item.id === locator.slice(0, 6));
      const problem = citation.valid ? {} : { problem: citation.reason };
      if (!passage || !source) return { ref: citation.label, problem: citation.valid ? "" : citation.reason };
      const { id, title, publisher, date, language } = source;
      return { ref: citation.label, ...problem, id, locator: locatorOf(passage), title, publisher, date, language, text: passage.text, ...("speaker" in passage ? { speaker: passage.speaker } : {}) };
    });
  });
}

export function statementsOf(run: Run): Statement[] {
  return answered(run).flatMap(({ case: id }) => {
    const row = caseOf(id);
    return claims(run, id).map((claim, index) => ({
      case: id, index, language: row.language, cited: claim.references.length > 0, text: claim.text, section: claim.section,
      ...(claim.topic ? { topic: claim.topic } : {}), passages: passagesOf(claim.references, row),
    }));
  });
}

// One fixed random order per run. It depends on the names only and never on an answer or a label.
const place = (run: Run, id: string, index: number | string) => createHash("sha256").update(`${run.id} ${id} ${index}`).digest("hex");
const shuffled = (run: Run, rows: Statement[]) => rows
  .map(row => ({ row, at: place(run, row.case, row.index) })).sort((a, b) => a.at.localeCompare(b.at)).map(({ row }) => row);

const wrongLabel = (label: Support | null | undefined) => !!label && label !== "supported";
const flagged = (draft: Review | undefined, row: Statement) => wrongLabel(draft?.cases[row.case]?.statements[row.index]?.label);
export const sampleSize = { cited: 50, bare: 15 };

function strata(run: Run, draft: Review | undefined, language: Language, cited: boolean) {
  const rows = statementsOf(run).filter(row => row.language === language && row.cited === cited);
  const others = shuffled(run, rows.filter(row => !flagged(draft, row)));
  return { rows, doubtful: rows.filter(row => flagged(draft, row)), others, sample: others.slice(0, cited ? sampleSize.cited : sampleSize.bare) };
}

// Everything the draft calls wrong, mixed with a random sample of the rest. The reviewer is not told which is which.
export function shortList(run: Run, draft: Review | undefined) {
  return shuffled(run, (["en", "ar"] as const).flatMap(language => [true, false].flatMap(cited => {
    const { doubtful, sample } = strata(run, draft, language, cited);
    return [...doubtful, ...sample];
  })));
}

export const sets = ["short", "answers", "all"] as const;
export type Choice = { set: (typeof sets)[number]; read: Language[] };
export type Item = { kind: "statement"; case: string; index: number; cited: boolean; passages: Passage[] } | { kind: "answer"; case: string };

// Everything the page shows. The draft only decides what is on the short list. Its labels never leave this function.
export function reviewData(run: Run, draft: Review | undefined, review: Review | null, { set, read }: Choice) {
  const readable = (languages: Language[]) => languages.every(language => read.includes(language));
  const items: (Item & { decided: boolean })[] = set === "answers"
    ? answered(run).map(({ case: id }) => id).sort((a, b) => place(run, a, "answer").localeCompare(place(run, b, "answer")))
      .filter(id => readable([caseOf(id).language])).map(id => ({ kind: "answer", case: id, decided: !!review?.cases[id]?.outcome }))
    : (set === "short" ? shortList(run, draft) : statementsOf(run))
      .filter(row => readable([row.language, ...row.passages.flatMap(item => "language" in item ? [item.language] : [])]))
      .map(({ case: id, index, cited, passages }) => ({ kind: "statement", case: id, index, cited, passages, decided: !!review?.cases[id]?.statements[index]?.checked }));
  const queue = items.filter(row => !row.decided).map(({ decided, ...row }): Item => { void decided; return row; });
  const ids = [...new Set(queue.map(row => row.case))];
  const scopes = ids.flatMap(id => scopeOf(caseOf(id)));
  return {
    run: run.id, done: items.length - queue.length, total: items.length, queue,
    cases: Object.fromEntries(ids.map(id => {
      const row = caseOf(id);
      const result = run.results.find(item => item.case === id)!;
      return [id, {
        language: row.language, surface: row.surface, questions: row.turns, usable: usableAnswer(row, result), answer: result.turns.at(-1)!.answer,
        claims: claims(run, id).map(({ text, section, topic }) => ({ text, section, topic })),
        expected: behaviors[row.behavior], facts: row.facts.map(fact => fact.text), prohibited: row.prohibited.map(rule => rule.text), sources: scopeOf(row).map(source => source.id),
      }];
    })),
    sources: Object.fromEntries(scopes.map(source => [source.id, sourceEvidence(source)])),
  };
}
export type ReviewData = ReturnType<typeof reviewData>;

const note = z.string().trim().min(1).max(1000).optional();
export const decisionSchema = z.union([
  z.strictObject({ case: z.string().max(80), statement: z.number().int().nonnegative(), label: z.enum(supports).nullable(), error: z.string().trim().min(1).max(60).optional(), note }),
  z.strictObject({ case: z.string().max(80), outcome: z.enum(outcomes), behavior: z.boolean(), note }),
]);
export type Decision = z.infer<typeof decisionSchema>;
type Reviewer = Exclude<Review["reviewer"], "ai-draft">;

const pathOf = (dir: string, run: string, reviewer: Reviewer) => join(/*turbopackIgnore: true*/ dir, `${runId.parse(run)}.${reviewer}.json`);
export function loadReview(dir: string, run: string, reviewer: Reviewer) {
  const path = pathOf(dir, run, reviewer);
  // A damaged file throws here, so nothing is ever written over it.
  return existsSync(path) ? reviewSchema.parse(JSON.parse(readFileSync(path, "utf8"))) : null;
}

// Reads, changes and writes in one step without waiting in between, so two open tabs cannot undo each other.
export function decide(dir: string, run: Run, decision: Decision, reviewer: Reviewer) {
  const review = reviewForm(run, reviewer);
  for (const [id, row] of Object.entries(loadReview(dir, run.id, reviewer)?.cases ?? {})) {
    if (row.statements.map(item => item.text).join("\n") !== review.cases[id]?.statements.map(item => item.text).join("\n")) {
      throw new Error(`The stored review of ${id} does not match its answer`);
    }
    review.cases[id] = row;
  }
  const target = review.cases[decision.case];
  if (!target) throw new Error("There is no answered case " + decision.case);
  if ("outcome" in decision) {
    const usable = usableAnswer(caseOf(decision.case), run.results.find(row => row.case === decision.case)!);
    if (!usable && (decision.outcome !== "incorrect" || decision.behavior)) throw new Error(`The answer to ${decision.case} cannot be used, so it is incorrect`);
    const { outcome, behavior } = decision;
    review.cases[decision.case] = { outcome, behavior, statements: target.statements, ...(decision.note ? { note: decision.note } : {}) };
  } else {
    const { statement, label, error } = decision;
    const claim = claims(run, decision.case)[statement];
    if (!claim) throw new Error("There is no such statement in " + decision.case);
    if (claim.references.length && !label) throw new Error("A statement with a reference needs a label");
    if (!claim.references.length && label === "supported") throw new Error("A statement without a reference has no passage that supports it");
    target.statements[statement] = { text: claim.text, label, ...(wrongLabel(label) && error ? { error } : {}), ...(decision.note ? { note: decision.note } : {}), checked: true };
  }
  mkdirSync(dir, { recursive: true });
  const path = pathOf(dir, run.id, reviewer);
  writeFileSync(path + ".tmp", JSON.stringify(reviewSchema.parse(review), null, 1) + "\n");
  renameSync(path + ".tmp", path);
  return review;
}

const labelOf = (review: Review, row: Statement) => {
  const item = review.cases[row.case]?.statements[row.index];
  return item?.checked || (item?.label ?? null) !== null ? item!.label : undefined;
};

// The share of statements that fit their passages. The doubtful ones are all reviewed and count once each. The
// sample stands for all others, so its share is multiplied. Null until the short list of a language is complete.
export function estimate(run: Run, review: Review, draft: Review | undefined) {
  return (["en", "ar"] as const).map(language => {
    const { rows, doubtful, others, sample } = strata(run, draft, language, true);
    const seen = (list: Statement[]) => list.filter(row => labelOf(review, row) !== undefined);
    const bad = (list: Statement[]) => list.filter(row => wrongLabel(labelOf(review, row))).length;
    const everything = seen(rows).length === rows.length;
    const complete = rows.length > 0 && seen(doubtful).length === doubtful.length && seen(sample).length === sample.length;
    const range = sample.length ? wilson(bad(sample), sample.length)! : [0, 0];
    const fits = (rate: number) => 1 - (bad(doubtful) + others.length * rate) / rows.length;
    const exact = 1 - bad(rows) / rows.length;
    return {
      language, statements: rows.length, reviewed: seen(rows).length, complete,
      fits: !complete ? null : everything ? { share: exact, low: exact, high: exact }
        : { share: fits(sample.length ? bad(sample) / sample.length : 0), low: fits(range[1]), high: fits(range[0]) },
    };
  });
}

export function agreement(run: Run, review: Review, draft: Review) {
  const both = statementsOf(run).flatMap(row => {
    const person = labelOf(review, row);
    const said = draft.cases[row.case]?.statements[row.index];
    return person === undefined || !said ? [] : [{ case: row.case, text: row.text, person, draft: said.label }];
  });
  const count = (person: boolean, ai: boolean) => both.filter(row => wrongLabel(row.person) === person && wrongLabel(row.draft) === ai).length;
  return {
    compared: both.length, bothFine: count(false, false), bothWrong: count(true, true), missedByDraft: count(true, false), notConfirmed: count(false, true),
    differences: both.filter(row => wrongLabel(row.person) !== wrongLabel(row.draft)),
  };
}
