import { ArrowUpRight, Check, CircleAlert, CircleSlash } from "lucide-react";
import type { CheckedStatement, Language, Status } from "@/lib/analysis";
import { formatReference, type PassageTarget } from "@/lib/citations";
import { labels } from "@/lib/report-labels";
import { MixedText } from "./ui";

const icons = { matched: Check, review: CircleAlert, unsupported: CircleSlash, unlocated: CircleSlash } satisfies Record<Status, unknown>;

type Props = { language: Language; navigate: (target: PassageTarget) => void };

export function Statement({ row, language, navigate }: Props & { row: CheckedStatement }) {
  const t = labels[language];
  const Icon = icons[row.status];
  return (
    <li className="statement">
      <p><MixedText text={row.text} language={language} /></p>
      <div className="support">
        <span className="status" data-status={row.status}><Icon size={13} />{t.status[row.status]}</span>
        {row.references.map(({ citation, state, quoted }, i) => citation.valid ? (
          <span key={i}>
            <button type="button" onClick={() => navigate({ ...citation.target })} title={citation.passage.text}>
              <bdi dir="ltr">{formatReference(citation.source.id, citation.passage)}</bdi><ArrowUpRight size={12} />
            </button>
            {state === "matched" ? quoted && <small>{t.quoted}</small> : <small className="flag">{t[state as "unretrieved" | "unchecked"]}</small>}
          </span>
        ) : (
          <span key={i} className="flag"><bdi dir="ltr">{citation.label}</bdi> · {
            state === "unchecked" ? t.unchecked : t.reasons[citation.reason as keyof typeof t.reasons]}</span>
        ))}
      </div>
      {row.notes.map((note, i) => <div className="flag" key={i}>
        {t[note.code]} {note.code === "quote" && <bdi>{note.value.slice(0, 160)}</bdi>}
      </div>)}
    </li>
  );
}

export function Statements({ rows, empty, ...props }: Props & { rows: CheckedStatement[]; empty?: string }) {
  if (!rows.length) return <p className="none">{empty ?? labels[props.language].none}</p>;
  return <ul className="statements">{rows.map((row, i) => <Statement key={i} row={row} {...props} />)}</ul>;
}

export function Conflicts({ rows, ...props }: Props & { rows: { topic: string; positions: CheckedStatement[] }[] }) {
  if (!rows.length) return <p className="none">{labels[props.language].none}</p>;
  return rows.map((row, i) => (
    <div className="conflict" key={i}>
      <h3><MixedText text={row.topic} language={props.language} /></h3>
      <Statements rows={row.positions} {...props} />
    </div>
  ));
}
