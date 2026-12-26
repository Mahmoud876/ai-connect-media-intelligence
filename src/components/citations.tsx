import { useMemo, useState } from "react";
import { ArrowUpRight, CircleAlert, ScanText } from "lucide-react";
import type { ChatTurn } from "@tensorpass/aiconnect-react";
import { checkAnswer, checkReference, formatReference, type Citation, type PassageTarget } from "../lib/citations";
import { turnEvidence } from "../lib/turn-evidence";
import type { Source } from "../lib/source";

type Props = { rows: Source[]; navigate: (target: PassageTarget) => void };

function Preview({ citation, navigate, retrieved }: {
  citation: Citation; navigate: Props["navigate"]; retrieved?: boolean;
}) {
  if (!citation.valid) return (
    <div className="citation-warning">
      <CircleAlert size={14} /><span>Invalid reference <bdi>{citation.label}</bdi> · {citation.reason}</span>
    </div>
  );
  const { source, passage, target, quoted, unmatched } = citation;
  return (
    <div className="citation-preview">
      <button type="button" onClick={() => navigate({ ...target })}>
        <span dir="ltr">{formatReference(source.id, passage)}</span><ArrowUpRight size={14} />
      </button>
      <div><bdi lang={source.language}>{source.publisher}</bdi> · {source.date}{quoted && " · Quote matched"}</div>
      <p dir="auto" lang={source.language}>{passage.text}</p>
      {unmatched.map((quote, i) => <div className="citation-warning" key={i}>
        <CircleAlert size={14} /><span>Nearby quotation not found in this passage: <bdi>{quote.slice(0, 90)}</bdi></span>
      </div>)}
      {retrieved && <div>Retrieved this turn</div>}
      {retrieved === false && <div className="citation-warning">
        <CircleAlert size={14} />No matching tool evidence on this turn.
      </div>}
    </div>
  );
}

export function AnswerReferences({ turn, rows, navigate }: Props & { turn: ChatTurn }) {
  const retrieved = useMemo(() => turnEvidence(turn.tools), [turn.tools]);
  if (!turn.answer.trim() || turn.blocked) return null;
  if (turn.failed || turn.stopped) return (
    <div className="citations">Incomplete answer. References and claims remain unchecked.</div>
  );
  const { references, limited } = checkAnswer(turn.answer, rows);
  const matched = references.filter(row => row.valid && !row.unmatched.length && retrieved(row)).length;
  return (
    <section className="citations" aria-label="Answer references">
      {references.some(row => row.valid)
        ? `${matched} of ${references.length} references match a passage retrieved on this turn. Claims remain unverified.`
        : "No valid passage citation. Treat this answer as unverified."}
      {references.map((citation, i) =>
        <Preview key={i} citation={citation} navigate={navigate} retrieved={retrieved(citation)} />)}
      {limited && <div className="citation-warning">Check limit exceeded. Some text remains unchecked.</div>}
    </section>
  );
}

export function CitationLookup({ rows, navigate }: Props) {
  const [value, setValue] = useState("");
  const citation = value.trim() ? checkReference(value.trim(), rows) : null;
  return (
    <details className="citation-lookup">
      <summary><ScanText size={14} />Check a citation</summary>
      <input aria-label="Passage citation" dir="ltr" maxLength={2100} autoComplete="off"
        placeholder="[ID §number] or [ID MM:SS | Speaker]"
        value={value} onChange={event => setValue(event.target.value)} />
      <div className="citations" aria-live="polite">
        {citation && <Preview citation={citation} navigate={navigate} />}
        {citation?.valid && "Reference matched. Claim remains unverified."}
      </div>
    </details>
  );
}
