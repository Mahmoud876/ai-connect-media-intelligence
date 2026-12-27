import { Fragment, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, CircleAlert, ScanText } from "lucide-react";
import type { ChatTurn } from "@tensorpass/aiconnect-react";
import {
  checkAnswer, checkReference, formatReference, mergeReferences, reasons, type Citation, type PassageTarget,
} from "../lib/citations";
import { byPublication } from "../lib/evidence";
import { directionOf } from "../lib/report-labels";
import {
  createLedger, missingTerms, retrievedBefore, turnEvidence, withheldSources, type Ledger,
} from "../lib/turn-evidence";
import type { Source } from "../lib/source";

type Props = { rows: Source[]; navigate: (target: PassageTarget) => void };

function Preview({ citation, navigate, retrieved, missing = [] }: {
  citation: Citation; navigate: Props["navigate"]; retrieved?: "now" | "earlier" | "never"; missing?: string[];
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
      <p dir={directionOf(source.language)} lang={source.language}>{passage.text}</p>
      {unmatched.map((quote, i) => <div className="citation-warning" key={i}>
        <CircleAlert size={14} /><span>Nearby quotation not found in this passage: <bdi>{quote.slice(0, 90)}</bdi></span>
      </div>)}
      {retrieved === "now" && <div>Retrieved this turn</div>}
      {missing.length > 0 && <div className="citation-warning">
        <CircleAlert size={14} /><span>Found by a partial match that lacks: <bdi>{missing.join(", ")}</bdi></span>
      </div>}
      {retrieved === "earlier" && <div className="citation-warning">
        <CircleAlert size={14} />Retrieved earlier in this chat, not for this answer.
      </div>}
      {retrieved === "never" && <div className="citation-warning">
        <CircleAlert size={14} />No matching tool evidence on this turn or earlier in this chat.
      </div>}
    </div>
  );
}

// An ID never breaks at its hyphen.
function Ids({ ids }: { ids: string[] }) {
  return ids.map((id, i) => <Fragment key={id}>{i > 0 && ", "}<bdi className="whitespace-nowrap">{id}</bdi></Fragment>);
}

export function AnswerReferences({ turn, rows, navigate, ledger: shared }: Props & { turn: ChatTurn; ledger?: Ledger }) {
  // The SDK hands over one turn at a time. Turns mount in order, so the claimed number is the turn's place.
  const [ledger] = useState(() => shared ?? createLedger());
  const [place] = useState(() => ledger.claim());
  const entries = useSyncExternalStore(ledger.subscribe, ledger.snapshot, ledger.snapshot);
  useEffect(() => ledger.record(place, turn.tools), [ledger, place, turn.tools]);
  useEffect(() => () => ledger.drop(place), [ledger, place]);
  const now = useMemo(() => turnEvidence(turn.tools), [turn.tools]);
  const missing = useMemo(() => missingTerms(turn.tools), [turn.tools]);
  const before = useMemo(() => retrievedBefore(entries, place), [entries, place]);
  if (!turn.answer.trim() || turn.blocked) return null;
  if (turn.failed || turn.stopped) return (
    <div className="citations">Incomplete answer. References and claims remain unchecked.</div>
  );
  const { references: found, limited } = checkAnswer(turn.answer, rows);
  // A source in scope that is only named was never checked. One notice lists them all. Everything else that
  // fails, an unknown source included, keeps its own warning.
  const isBare = (row: Citation) => !row.valid && row.reason === reasons.bare;
  const bare = [...new Set(found.filter(isBare).map(row => row.label.replace(/[[\]\s]/g, "")))].sort();
  const references = mergeReferences(found.filter(row => !isBare(row)));
  const withheld = withheldSources(turn.tools);
  const retrieved = (row: Citation) => now(row) ? "now" : before(row) ? "earlier" : "never";
  const count = (when: string) =>
    references.filter(row => row.valid && !row.unmatched.length && retrieved(row) === when).length;
  const earlier = count("earlier");
  const order = [...new Map(references.flatMap(row => row.valid ? [[row.source.id, row.source] as const] : [])).values()]
    .sort(byPublication);
  return (
    <section className="citations" aria-label="Answer references">
      {references.some(row => row.valid)
        ? `${count("now")} of ${references.length} references match a passage retrieved on this turn. ${
          earlier ? `${earlier} more ${earlier === 1 ? "matches" : "match"} a passage retrieved earlier in this chat. ` : ""
        }${bare.length ? `${bare.length} ${bare.length === 1 ? "source is" : "sources are"} named without a passage. ` : ""}Claims remain unverified.`
        : "No valid passage citation. Treat this answer as unverified."}
      {references.map((citation, i) =>
        <Preview key={i} citation={citation} navigate={navigate} retrieved={retrieved(citation)} missing={missing(citation)} />)}
      {bare.length > 0 && <div className="citation-warning">
        <CircleAlert size={14} /><span>Named without a passage, so nothing was checked: <Ids ids={bare} /></span>
      </div>}
      {withheld.length > 0 && <div className="citation-warning">
        <CircleAlert size={14} /><span>The content guard kept these sources from the AI. Read them in the library: <Ids ids={withheld} /></span>
      </div>}
      {order.length > 1 && <div>Publication order from the source records: {order.map(row =>
        `${row.id} (${row.date})`).join(", ")}.</div>}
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
