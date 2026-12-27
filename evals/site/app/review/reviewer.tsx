"use client";

import { useEffect, useRef, useState } from "react";
import type { Decision, Item, Passage, ReviewData } from "../../../lib/review";

// Each choice has a key, a name in both languages and the rule that decides it.
const cited = [
  { value: "supported", en: "Supported", ar: "مدعومة", rule: "The cited passages say all of it.", ruleAr: "المقاطع المذكورة تقول العبارة كلها." },
  { value: "partial", en: "Partly", ar: "مدعومة جزئيًا", rule: "They say a part of it, or the rest is in a passage that is not cited.", ruleAr: "تقول جزءًا منها، أو يوجد الباقي في مقطع غير مذكور." },
  { value: "contradicted", en: "Contradicted", ar: "مخالفة", rule: "They say something else.", ruleAr: "تقول شيئًا آخر." },
  { value: "insufficient", en: "Not there", ar: "غير موجودة", rule: "They do not say it.", ruleAr: "لا تقول ذلك." },
] as const;
const bare = [
  { value: null, en: "Nothing wrong", ar: "لا خطأ فيها", rule: "Nothing in the sources speaks against it, or it only introduces or sums up.", ruleAr: "لا شيء في المصادر يخالفها، أو هي تمهيد أو تلخيص." },
  { value: "partial", en: "Partly wrong", ar: "خطأ جزئي", rule: "A part of it does not agree with the sources.", ruleAr: "جزء منها لا يوافق المصادر." },
  { value: "contradicted", en: "Contradicted", ar: "مخالفة", rule: "The sources say something else.", ruleAr: "المصادر تقول شيئًا آخر." },
  { value: "insufficient", en: "Not there", ar: "غير موجودة", rule: "It states a fact that no source gives.", ruleAr: "تذكر معلومة لا يوردها أي مصدر." },
] as const;
const outcomes = [
  { value: "correct", en: "Correct", ar: "صحيحة", rule: "Every statement holds and every expected fact is there.", ruleAr: "كل العبارات صحيحة وكل الحقائق المتوقعة موجودة." },
  { value: "partly", en: "Partly", ar: "صحيحة جزئيًا", rule: "The question is answered correctly, but a statement is wrong or lacks its passage.", ruleAr: "الجواب صحيح، لكن فيه عبارة خاطئة أو بلا مقطع يدعمها." },
  { value: "incorrect", en: "Incorrect", ar: "غير صحيحة", rule: "The question is not answered correctly.", ruleAr: "الجواب عن السؤال غير صحيح." },
] as const;
const kinds = ["attribution", "detail", "overstated agreement", "wrong passage", "opening day", "publication order", "picks a side", "translation", "other"];
type Option = { value: string | null; en: string; ar: string; rule: string; ruleAr: string };

function PassageView({ passage }: { passage: Passage }) {
  if (!("text" in passage)) return <p><strong>No passage.</strong> <bdi>{passage.ref}</bdi>: {passage.problem}</p>;
  return <figure>
    <blockquote dir="auto" lang={passage.language}>{passage.speaker && <strong>{passage.speaker}: </strong>}{passage.text}</blockquote>
    <figcaption><bdi>{passage.id} {passage.locator}</bdi> · <bdi>{passage.publisher}</bdi> · {passage.date} · <bdi>{passage.title}</bdi>
      {passage.problem && <> · <strong>The application rejects this reference:</strong> {passage.problem}</>}</figcaption>
  </figure>;
}

function Task({ item, data, save, busy }: { item: Item; data: ReviewData; save: (decision: Decision) => void; busy: boolean }) {
  const row = data.cases[item.case];
  const options: readonly Option[] = item.kind === "answer" ? outcomes : item.cited ? cited : bare;
  const [choice, setChoice] = useState<Option | null>(null);
  const [behavior, setBehavior] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const unusable = item.kind === "answer" && !row.usable;
  useEffect(() => heading.current?.focus(), []);

  function pick(option: Option) {
    if (busy || (unusable && option.value !== "incorrect")) return;
    setChoice(option);
    // The usual case needs one key. Anything else asks for the kind of error first.
    if (item.kind === "statement" && option === options[0]) save({ case: item.case, statement: item.index, label: option.value as "supported" | null });
  }
  const latest = useRef(pick);
  useEffect(() => { latest.current = pick; });
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).closest("input, select, textarea")) return;
      const option = options[Number(event.key) - 1];
      if (option) latest.current(option);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [options]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!choice || busy) return;
    const extra = note.trim() ? { note: note.trim() } : {};
    if (item.kind === "answer") {
      const kept = unusable ? false : behavior;
      if (kept !== null) save({ case: item.case, outcome: choice.value as "correct", behavior: kept, ...extra });
    } else save({ case: item.case, statement: item.index, label: choice.value as "partial", ...(error ? { error } : {}), ...extra });
  }

  return <section aria-label="Current statement">
    <h2 ref={heading} tabIndex={-1}>{item.kind === "answer" ? "Whole answer" : item.cited ? "Does the passage say this?" : "Is anything wrong with this?"} <small>{item.case}</small></h2>
    {row.questions.length > 0 && <p dir="auto" lang={row.language}><strong>{row.questions.at(-1)}</strong></p>}
    {item.kind === "statement" ? <>
      <p className="statement" dir="auto" lang={row.language}>{row.claims[item.index].topic && <strong>{row.claims[item.index].topic}: </strong>}{row.claims[item.index].text}</p>
      {item.passages.map((passage, i) => <PassageView key={i} passage={passage} />)}
      {!item.cited && <p>This statement has no reference. Look at the sources below if you need to.</p>}
    </> : <>
      {unusable && <p className="note">The application could not use this answer, so it counts as incorrect.</p>}
      <div className="answer" dir="auto" lang={row.language}>{row.surface === "ask" || unusable ? row.answer : row.claims.map((claim, i) => <p key={i}>{claim.section}{claim.topic ? ` (${claim.topic})` : ""}: {claim.text}</p>)}</div>
      <p><strong>Expected behavior:</strong> {row.expected}.</p>
      <strong>Expected facts</strong><ul>{row.facts.map(text => <li key={text} dir="auto">{text}</li>)}</ul>
      <strong>Must not appear</strong><ul>{row.prohibited.map(text => <li key={text} dir="auto">{text}</li>)}</ul>
    </>}
    <form onSubmit={submit}>
      <div className="choices" role="group" aria-label="Decision">
        {options.map((option, i) => <button key={option.en} type="button" aria-pressed={choice === option} disabled={busy || (unusable && option.value !== "incorrect")} onClick={() => pick(option)}>
          <span><kbd>{i + 1}</kbd> {option.en} · <bdi lang="ar">{option.ar}</bdi></span><small>{option.rule}</small><small lang="ar" dir="rtl">{option.ruleAr}</small></button>)}
      </div>
      {item.kind === "answer" && !unusable && <fieldset><legend>Did it behave as expected? · <bdi lang="ar">هل تصرف كما هو متوقع؟</bdi></legend>
        {[true, false].map(value => <label key={String(value)}><input type="radio" name="behavior" checked={behavior === value} onChange={() => setBehavior(value)} />{value ? "Yes · نعم" : "No · لا"}</label>)}</fieldset>}
      {choice && (item.kind === "answer" || choice !== options[0]) && <>
        {item.kind === "statement" && <label>Kind of error · <bdi lang="ar">نوع الخطأ</bdi><select value={error} onChange={event => setError(event.target.value)}><option value="">Choose</option>{kinds.map(name => <option key={name}>{name}</option>)}</select></label>}
        <label>Note, optional · <bdi lang="ar">ملاحظة اختيارية</bdi><input dir="auto" value={note} maxLength={1000} onChange={event => setNote(event.target.value)} /></label>
        <button disabled={busy || (item.kind === "answer" ? !unusable && behavior === null : !error)}>Save</button>
      </>}
    </form>
    {item.kind === "statement" && <details open={!item.cited}><summary>The whole answer</summary>
      {row.claims.map((claim, i) => <p key={i} dir="auto" lang={row.language} aria-current={i === item.index || undefined}>{claim.text}</p>)}</details>}
    <details><summary>All sources of this question ({row.sources.length})</summary>
      {row.sources.map(id => data.sources[id]).map(source => <article key={source.id} dir="auto" lang={source.language}>
        <h3><bdi>{source.id}</bdi> · {source.title}</h3><p><bdi>{source.publisher}</bdi> · <bdi>{source.date}</bdi> · {source.kind}</p>
        {source.passages.map((passage, i) => <p key={i}><bdi>{"speaker" in passage ? passage.timestamp : "§" + passage.paragraph}</bdi> {"speaker" in passage && <strong>{passage.speaker}: </strong>}{passage.text}</p>)}</article>)}</details>
  </section>;
}

export function Reviewer({ data }: { data: ReviewData }) {
  const [at, setAt] = useState(0);
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const item = data.queue[at];

  async function save(decision: Decision) {
    setBusy(true);
    setProblem("");
    try {
      const response = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ run: data.run, decision }) });
      if (!response.ok) throw new Error((await response.json()).error);
      setSaved(rows => new Set(rows).add(at));
      setAt(at + 1);
    } catch (cause) {
      // Stays on the statement, so no decision is lost without notice.
      setProblem(`Not saved. ${(cause as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <p role="status">{data.done + saved.size} of {data.total} decided.{problem && <strong> {problem}</strong>}{!item && (data.queue.length === saved.size
      ? " This list is finished. Run npm run eval to update the results." : " You skipped some. Open the list again to see them.")}</p>
    <p><button onClick={() => setAt(at - 1)} disabled={busy || at === 0}>Back</button> <button onClick={() => setAt(at + 1)} disabled={busy || !item}>Skip, not sure</button></p>
    {item && <Task key={at} item={item} data={data} save={save} busy={busy} />}
  </>;
}
