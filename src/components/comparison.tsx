import { ArrowUpRight, FileText, GitCompareArrows, LoaderCircle, RotateCcw, Sparkles, Square } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { analysisLimitMs, maxSources, minSources, type Language } from "@/lib/analysis";
import { locatorOf, type PassageTarget } from "@/lib/citations";
import { byPublication, sourceEvidence } from "@/lib/evidence";
import { examples } from "@/lib/examples";
import { countsLine, createReport, missingLines, reportDetails, warningsOf, type Report } from "@/lib/report";
import { directionOf, labels } from "@/lib/report-labels";
import type { Source } from "@/lib/source";
import { mediaIcons } from "./reader";
import { Conflicts, Statements } from "./statement";
import { dateOf } from "./ui";
import { useAnalysis, type Answer } from "./use-analysis";

const minutes = analysisLimitMs / 60_000;
const problems = {
  stopped: "Stopped before it finished.",
  expired: `No complete answer within ${minutes} minutes, so the request was stopped.`,
  withheld: "The content guard withheld this answer.",
  invalid: "The AI's answer was cut off or not in the expected format, so it was not used.",
};

type Props = {
  sources: Source[]; navigate: (target: PassageTarget) => void;
  onDraft: (draft: boolean) => void; onRunning: (running: boolean) => void; onReport: (report: Report) => void;
};

function Workspace({ sources: chosen, navigate, onDraft, onRunning, onReport }: Props) {
  const [sources] = useState(() => [...chosen].sort(byPublication));
  const { run, ready, partial, start, retry, stop, connected, running, activity } = useAnalysis(sources);
  const [language, setLanguage] = useState<Language>("en");
  const [savedRun, setSavedRun] = useState<Answer>();
  const [opened, setOpened] = useState<Answer>();
  const outcome = run?.outcome;
  // A complete analysis goes first. An incomplete one is on screen when it is all there is, or on request.
  const partialShown = !!partial && (!ready || opened === partial);
  const shown = partialShown ? partial : ready;
  const draft = useMemo(() => shown && {
    language: shown.language, provider: shown.provider, sources, analysis: shown.outcome.analysis, retrieved: shown.outcome.retrieved,
  }, [shown, sources]);
  const details = useMemo(() => draft && reportDetails(draft), [draft]);
  const unsaved = running || (!!shown && savedRun !== shown);
  useEffect(() => { onDraft(unsaved); }, [onDraft, unsaved]);
  useEffect(() => () => onDraft(false), [onDraft]);
  useEffect(() => { onRunning(running); return () => onRunning(false); }, [onRunning, running]);
  // The analysis lives in this tab only, and another one costs the reader time and credit.
  useEffect(() => {
    if (!unsaved) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);

  function generate() {
    if (!draft || !ready || partialShown) return;
    setSavedRun(ready);
    onReport(createReport({ ...draft, createdAt: new Date().toISOString(),
      id: Array.from(crypto.getRandomValues(new Uint32Array(4)), part => part.toString(36)).join("-") }));
  }

  const t = draft && labels[draft.language];
  const text = draft ? { lang: draft.language, dir: directionOf(draft.language) } : {};
  const names = labels.en.languages;
  const again = draft?.language === language;
  // A report is always in the language of its analysis. Another language needs its own run.
  const mismatch = !!ready && ready.language !== language;
  return (
    <>
      <div className="research-bar">
        <label className="scope-picker">AI and report language
          <select value={language} disabled={running} onChange={event => setLanguage(event.target.value as Language)}>
            <option value="en">English</option><option value="ar">العربية (Arabic)</option>
          </select>
        </label>
        {running ? <button className="secondary" onClick={stop}><Square size={14} />Stop</button> :
          <button className={again && !partialShown ? "secondary" : "primary"} onClick={() => start(language)}>
            <Sparkles size={15} />{!connected ? "Connect AI to compare" : !draft ? "Compare with AI" :
              again ? "Compare again" : `Compare in ${names[language]}`}
          </button>}
        {ready && !partialShown && !running && <button className={mismatch ? "secondary" : "primary"} onClick={generate}>
          <FileText size={15} />{mismatch ? `Save ${names[ready.language]} report` : "Generate report"}
        </button>}
      </div>
      <div className="run-status" role="status">
        {running && <><LoaderCircle className="spin" size={15} /><span>{activity}… {run?.slow
          ? `This is taking longer than usual. It stops by itself after ${minutes} minutes, or press Stop.`
          : "This usually takes one to two minutes on your AI account. You can keep reading in the library."}</span></>}
        {run && outcome && outcome.status !== "ready" && outcome.status !== "incomplete" && <div className="retry">
          <div className="flag">{outcome.status === "failed" ? outcome.message : problems[outcome.status]} {
            shown ? `The earlier ${names[shown.language]} analysis is still below.` : "Nothing was kept."}</div>
          <button className="secondary" onClick={retry}><RotateCcw size={14} />{
            run.language === language ? "Try again" : `Try again in ${names[run.language]}`}</button>
          <span>A new try uses your AI account.</span>
        </div>}
        {outcome?.status === "incomplete" && <div className="flag">The AI’s answer is incomplete.</div>}
        {outcome?.status === "ready" && !mismatch && "Check the evidence below, then generate the report."}
        {!running && mismatch && !partialShown && `The analysis below is in ${names[ready.language]}. For a report in ${
          names[language]}, compare in ${names[language]} first.`}
        {!run && "The passages below come straight from the source records and need no AI account. AI adds claims, agreements, conflicts and gaps."}
      </div>
      {partial && !running && <div className="incomplete" role="group" aria-label="Incomplete analysis">
        <p><strong>{ready ? "The latest answer is incomplete. The complete analysis is kept." :
          "This analysis is incomplete, so no report can be made from it."}</strong></p>
        <ul>{missingLines(partial.outcome.missing, "en").map(line => <li key={line}>{line}</li>)}</ul>
        <p>{partial.outcome.missing.some(row => row.code === "withheld")
          ? "Comparing the same sources again would not change this. Choose other sources for a report."
          : "Compare again to retry. This uses your AI account."}</p>
        {ready && <button className="secondary" onClick={() => setOpened(partialShown ? undefined : partial)}>
          {partialShown ? "Show the complete analysis" : "Show the incomplete answer"}</button>}
      </div>}
      {details && t && draft && <div className="legend" {...text}>
        <p>{countsLine(details, draft.language)} {t.notProof}</p>
        {warningsOf({ ...details, missing: [] }, draft.language).map(warning => <p className="flag" key={warning}>{warning}</p>)}
      </div>}
      <div className="columns" role="group" aria-label="Sources side by side" tabIndex={0}>
        {sources.map(source => {
          const Icon = mediaIcons[source.kind];
          const claims = details?.claims.find(row => row.id === source.id)?.statements;
          const own = { lang: source.language, dir: directionOf(source.language) };
          return (
            <section className="column" key={source.id} aria-label={source.id}>
              <div className="column-head">
                <div className="meta"><Icon size={14} /> {source.id} · {source.kind}</div>
                <h2 {...own}>{source.title}</h2>
                <dl>
                  <dt>Publisher</dt><dd><bdi lang={source.language}>{source.publisher}</bdi></dd>
                  <dt>Published</dt><dd><time dateTime={source.date}>{dateOf(source, true)}</time></dd>
                  <dt>Language</dt><dd>{labels.en.languages[source.language]}</dd>
                  <dt>Topic</dt><dd>{source.topic}</dd>
                </dl>
              </div>
              {claims && t && draft && <div className="claims" {...text}>
                <h3>{t.claims}</h3>
                <Statements rows={claims} empty={t.noClaims} language={draft.language} navigate={navigate} />
              </div>}
              <details open={!details}>
                <summary>Original passages</summary>
                <ol {...own}>{sourceEvidence(source).passages.map(passage => (
                  <li key={locatorOf(passage)}>
                    <button type="button" onClick={() => navigate({ id: source.id, locator: locatorOf(passage) })}
                      aria-label={`Open ${source.id} ${locatorOf(passage)}`}><bdi dir="ltr">{locatorOf(passage)}</bdi><ArrowUpRight size={12} /></button>
                    <p>{"speaker" in passage && <strong>{passage.speaker}: </strong>}{passage.text}</p>
                  </li>
                ))}</ol>
              </details>
            </section>
          );
        })}
      </div>
      {details && t && draft && <div className="analysis" {...text}>
        {/* Normally read in the report. An incomplete answer gets no report, so all of it is shown here. */}
        {partialShown && <>
          <h2>{t.summary}</h2>
          <Statements rows={details.summary} language={draft.language} navigate={navigate} />
          <h2>{t.findings}</h2>
          <Statements rows={details.findings} language={draft.language} navigate={navigate} />
        </>}
        <h2>{t.agreements}</h2>
        <Statements rows={details.agreements} language={draft.language} navigate={navigate} />
        <h2>{t.conflicts}</h2>
        <Conflicts rows={details.conflicts} language={draft.language} navigate={navigate} />
        <h2>{t.gaps}</h2>
        <Statements rows={details.gaps} language={draft.language} navigate={navigate} />
      </div>}
    </>
  );
}

export function Comparison({ sources, library, selected, compare, browse, unsaved, choose, ...props }: Props & {
  selected: string[]; unsaved: boolean; compare: () => void; browse: () => void; choose: (ids: string[]) => void;
  library: Source[];
}) {
  const ids = sources.map(row => row.id);
  const differs = selected.length >= minSources && selected.length <= maxSources &&
    [...selected].sort().join() !== [...ids].sort().join();
  const ready = ids.length >= minSources;
  return (
    <div className="research-body">
      <h1>Compare sources</h1>
      <p className="lead">{ready ? `${ids.length} sources, oldest publication first.` :
        `Select ${minSources} to ${maxSources} sources in the library, or start with an example. Reading them side by side needs no AI account.`}</p>
      {ready && differs && <div className="changed" role="note">
        <span>This comparison stays on {ids.join(", ")}. You have {selected.length} different sources selected.
          {unsaved && " Switching discards the AI analysis below."}</span>
        <button onClick={compare}><GitCompareArrows size={14} />Compare the selection</button>
      </div>}
      {ready ? <Workspace key={ids.join()} sources={sources} {...props} /> :
        <>
          <div className="research-bar">
            {differs && <button className="primary" onClick={compare}>Compare the {selected.length} selected sources</button>}
            <button className="secondary" onClick={browse}>Open the library</button>
          </div>
          <ul className="examples" aria-label="Example comparisons">{examples.map(({ ids, title, text }) => {
            const rows = library.filter(row => ids.includes(row.id));
            return <li key={title}>
              <h2>{title}</h2>
              <p>{text}</p>
              <p className="none">{rows.map((row, i) => <Fragment key={row.id}>{i > 0 && " · "}<bdi lang={row.language}>{row.publisher}</bdi></Fragment>)}</p>
              <button className="secondary" aria-label={`Compare these ${ids.length}: ${title}`} onClick={() => choose(ids)}><GitCompareArrows size={14} />Compare these {ids.length}</button>
            </li>;
          })}</ul>
        </>}
    </div>
  );
}
