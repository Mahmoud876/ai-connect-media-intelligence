import { ArrowLeft, ArrowUpRight, Check, Copy, Download, FileText, Printer, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { PassageTarget } from "@/lib/citations";
import { sourceEvidence } from "@/lib/evidence";
import { countsLine, fileName, reportDetails, toMarkdown, warningsOf, type Report } from "@/lib/report";
import { directionOf, labels, longDate } from "@/lib/report-labels";
import type { Source } from "@/lib/source";
import { Conflicts, Statements } from "./statement";
import { IconButton, MixedText } from "./ui";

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
          details.evidence.filter(item => item.source.id === row.id).length} / {sourceEvidence(row).passages.length}</p>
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

export function Reports({ reports, unreadable, failed, current, library, navigate, show, save, remove, compare }: {
  reports: Report[]; unreadable: number; failed: boolean; current: string; library: Source[]; navigate: Navigate;
  show: (id: string) => void; save: (report: Report) => void; remove: (id: string) => void; compare: () => void;
}) {
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState("");
  const report = reports.find(row => row.id === current);

  function tell(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2500);
  }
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
    const url = URL.createObjectURL(new Blob([toMarkdown(report)], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName(report);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="reports" data-open={!!report}>
      <section className="report-list" aria-label="Saved reports">
        <h2>Reports <span className="count">{reports.length}</span></h2>
        {failed && <p className="flag">Storage is full or unavailable. Reports last for this tab only. Download the ones you need.</p>}
        {unreadable > 0 && <p className="flag">{unreadable} saved {unreadable === 1 ? "entry" : "entries"} could not be read.</p>}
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
          <p className="snapshot">Fixed copy of {report.sources.length} sources. Later changes to your selection do not affect it.</p>
          <Document report={report} library={library} navigate={navigate} />
        </div>
      </section> : reports.length > 0 && <div className="empty report-view">Choose a report to read, rename or export it.</div>}
    </div>
  );
}
