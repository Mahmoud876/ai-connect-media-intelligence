import { ArrowLeft, ArrowUpRight, Check, Copy, Download, FileText, Printer, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { PassageTarget } from "@/lib/citations";
import { sourceEvidence } from "@/lib/evidence";
import { countsLine, fileName, reportDetails, toMarkdown, warningsOf, type Report } from "@/lib/report";
import { directionOf, labels, longDate } from "@/lib/report-labels";
import type { StoredReports } from "@/lib/report-store";
import type { Source } from "@/lib/source";
import { Conflicts, Statements } from "./statement";
import { IconButton, MixedText } from "./ui";
import { useNotice } from "./use-notice";
import { reportStore } from "./use-reports";

type Navigate = (target: PassageTarget) => void;

function Document({ report, library, navigate }: { report: Report; library: Source[]; navigate: Navigate }) {
  const { language, provider } = report;
  const t = labels[language];
  const details = useMemo(() => reportDetails(report, library), [report, library]);
  const props = { language, navigate };
  return (
    <article className="report" lang={language} dir={directionOf(language)} aria-label="Report preview">
      <h1><MixedText text={report.title} language={language} /></h1>
      <p className="byline">
        {t.created}: {longDate(report.createdAt, language)} · {t.analysisBy}: <bdi>{[provider.name, provider.model].filter(Boolean).join(" · ")}</bdi> · {t.synthetic}
      </p>
      <div className="legend">
        <p>{countsLine(details, language)} {t.notProof}</p>
        {warningsOf(details, language).map(warning => <p className="flag" key={warning}>{warning}</p>)}
      </div>
      <h2>{t.summary}</h2>
      <Statements rows={details.summary} {...props} />
      <h2>{t.findings}</h2>
      <Statements rows={details.findings} {...props} />
      <h2>{t.comparison}</h2>
      {details.claims.map(({ id, statements }) => <div key={id}>
        <h3><bdi dir="ltr">{id}</bdi> · <bdi>{details.timeline.find(row => row.id === id)?.publisher}</bdi></h3>
        <Statements rows={statements} empty={t.noClaims} {...props} />
      </div>)}
      <h3>{t.agreements}</h3>
      <Statements rows={details.agreements} {...props} />
      <h2>{t.conflicts}</h2>
      <Conflicts rows={details.conflicts} {...props} />
      <h2>{t.timeline}</h2>
      <p className="none">{t.timelineNote}</p>
      <ol className="timeline">{details.timeline.map(row => <li key={row.id}>
        <time dateTime={row.date}>{longDate(row.date, language)}</time>
        <span><bdi dir="ltr">{row.id}</bdi> · <bdi>{row.publisher}</bdi> · <bdi lang={row.language}>{row.title}</bdi></span>
      </li>)}</ol>
      <h2>{t.evidence}</h2>
      <p className="none">{t.evidenceNote}</p>
      {!details.evidence.length && <p className="none">{t.none}</p>}
      {details.evidence.map(row => <figure key={row.reference}>
        <figcaption>
          <button type="button" onClick={() => navigate({ id: row.source.id, locator: row.locator })}>
            <bdi dir="ltr">{row.reference}</bdi><ArrowUpRight size={12} />
          </button> <bdi>{row.source.publisher}</bdi>
          {!row.retrieved && <span className="flag"> · {t.unretrieved}</span>}
        </figcaption>
        <blockquote lang={row.source.language} dir={directionOf(row.source.language)}>{row.passage.text}</blockquote>
      </figure>)}
      {details.rejected.length > 0 && <>
        <h3>{t.rejected}</h3>
        <ul>{details.rejected.map((row, i) => <li className="flag" key={i}>
          <bdi dir="ltr">{row.label}</bdi> · {t.reasons[row.reason as keyof typeof t.reasons]}
        </li>)}</ul>
      </>}
      <h2>{t.gaps}</h2>
      <Statements rows={details.gaps} {...props} />
      <h2>{t.appendix}</h2>
      {details.timeline.map(row => <section className="appendix" key={row.id}>
        <h3><bdi dir="ltr">{row.id}</bdi> · <bdi lang={row.language}>{row.title}</bdi></h3>
        <p><bdi>{row.publisher}</bdi> · {t.published}: <bdi dir="ltr">{row.date}</bdi> · {t.format}: {t.kinds[row.kind]} · {
          t.language}: {t.languages[row.language]} · {t.topic}: {t.topics[row.topic]} · {t.passagesCited}: {
          details.evidence.filter(item => item.source.id === row.id).length}/{sourceEvidence(row).passages.length}</p>
      </section>)}
    </article>
  );
}

function Title({ report, save }: { report: Report; save: (report: Report) => void }) {
  const [value, setValue] = useState(report.title);
  return (
    <input className="report-title" aria-label="Report title" dir={directionOf(report.language)} lang={report.language}
      maxLength={160} value={value} onBlur={() => { if (!value.trim()) setValue(report.title); }}
      onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
      onChange={event => {
        setValue(event.target.value);
        // A blank title is never stored. Leaving the field empty restores the last one.
        if (event.target.value.trim()) save({ ...report, title: event.target.value });
      }} />
  );
}

function saveFile(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function StorageNotice({ stored }: { stored: StoredReports }) {
  const { damaged, copies, failed, unreadable } = stored;
  const [noRoom, setNoRoom] = useState(false);
  const [downloaded, setDownloaded] = useState("");
  const [deleting, setDeleting] = useState("");
  const [result, setResult] = useState("");
  const file = "signallens-damaged-reports.txt";

  function recover(keepCopy: boolean) {
    const count = reportStore.recover(keepCopy);
    setNoRoom(count === null);
    setResult(count === null ? "" : count === 1 ? "1 report recovered." : `${count} reports recovered.`);
  }
  function download() {
    const raw = reportStore.damagedData();
    saveFile(raw, file, "text/plain");
    setDownloaded(raw);
  }

  // Recovering without a copy is offered only for the exact data that was downloaded.
  const backedUp = damaged && noRoom && !!downloaded && downloaded === reportStore.damagedData();
  return (
    <>
      {result && <p className="storage" role="status">{result}</p>}
      {failed && <p className="flag">Storage is full or unavailable. Your latest changes last for this tab only. Download the reports you need, or delete one to make room.</p>}
      {unreadable > 0 && <p className="flag">{unreadable} saved {unreadable === 1 ? "entry" : "entries"} could not be read. {
        unreadable === 1 ? "It stays" : "They stay"} stored, unchanged.</p>}
      {(damaged || copies.length > 0) && <div className="storage" role="group" aria-label="Report storage">
        {damaged && <>
          <p className="flag">Your saved reports are damaged and cannot be read. Nothing has been deleted or overwritten.</p>
          <p>Recovery brings back every report that is still intact and keeps a copy of the damaged data. Until then, new reports last for this tab only.</p>
          {noRoom && <p className="flag" role="alert">There is no room to keep a copy, so nothing was changed. {
            backedUp ? "You have downloaded the data, so you can go on without a copy." : "Download the damaged data first."}</p>}
          <div>
            {backedUp ? <button onClick={() => recover(false)}>Recover without a copy</button> :
              <button onClick={() => recover(true)}>Recover reports</button>}
            <button onClick={download}><Download size={14} />Download damaged data</button>
          </div>
        </>}
        {copies.map(key => <div key={key}>
          <p>A copy of damaged report data is kept in this browser.</p>
          {deleting === key ? <>
            <button className="flag" onClick={() => { setDeleting(""); reportStore.deleteCopy(key); }}>Delete copy</button>
            <button onClick={() => setDeleting("")}>Cancel</button>
          </> : <>
            <button onClick={() => saveFile(reportStore.readCopy(key), file, "text/plain")}><Download size={14} />Download copy</button>
            <button onClick={() => setDeleting(key)}>Delete copy…</button>
          </>}
        </div>)}
      </div>}
    </>
  );
}

export function Reports({ stored, current, library, navigate, show, compare }: {
  stored: StoredReports; current: string; library: Source[]; navigate: Navigate;
  show: (id: string) => void; compare: () => void;
}) {
  const { reports, held, damaged } = stored;
  const { save, remove } = reportStore;
  const [notice, tell] = useNotice(2500);
  const [deleting, setDeleting] = useState("");
  const report = reports.find(row => row.id === current);
  // An open report brings the main heading of the page.
  const Heading = report ? "h2" : "h1";

  async function copy() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(toMarkdown(report));
      tell("Report copied as Markdown");
    } catch {
      tell("Clipboard unavailable. Download the report instead.");
    }
  }
  function download() {
    if (!report) return;
    saveFile(toMarkdown(report), fileName(report), "text/markdown");
  }

  return (
    <div className="reports" data-open={!!report}>
      <section className="report-list" aria-label="Saved reports">
        <Heading>Reports <span className="count">{reports.length}</span></Heading>
        <StorageNotice stored={stored} />
        {reports.map(row => <button key={row.id} aria-current={row.id === current} onClick={() => show(row.id)}>
          <strong dir={directionOf(row.language)} lang={row.language}>{row.title}</strong>
          <span>{longDate(row.createdAt, "en")} · {row.sources.length} sources · {labels.en.languages[row.language]}</span>
        </button>)}
        {!reports.length && <div className="empty"><FileText size={24} />Compare sources with AI, then generate a report.
          <button onClick={compare}>Go to Compare</button></div>}
      </section>
      {report ? <section className="report-view" aria-label="Report">
        <div className="report-bar">
          <IconButton label="Back to reports" icon={ArrowLeft} onClick={() => show("")} className="back" />
          <Title key={report.id} report={report} save={save} />
          <div className="report-actions">
            <button onClick={copy}>{notice.startsWith("Report copied") ? <Check size={15} /> : <Copy size={15} />}Copy</button>
            <button onClick={download}><Download size={15} />Download</button>
            <button onClick={() => window.print()}><Printer size={15} />Print</button>
            {deleting === report.id ? <>
              <button className="flag" onClick={() => { setDeleting(""); remove(report.id); }}>Delete report</button>
              <button onClick={() => setDeleting("")}>Cancel</button>
            </> : <IconButton label="Delete report…" icon={Trash2} onClick={() => setDeleting(report.id)} />}
          </div>
        </div>
        {notice && <div role="status" className="hint toast">{notice}</div>}
        <div className="report-scroll">
          {held.includes(report.id) && <p className="snapshot"><span className="flag">This report is not saved in this browser yet. {
            damaged ? "Recover the damaged storage in the report list, or download the report." :
              "Download it, or make room by deleting another report."}</span></p>}
          <p className="snapshot">Fixed copy of {report.sources.length} sources. Later changes to your selection do not affect it.</p>
          <Document report={report} library={library} navigate={navigate} />
        </div>
      </section> : reports.length > 0 && <div className="empty report-view">Choose a report to read, rename or export it.</div>}
    </div>
  );
}
