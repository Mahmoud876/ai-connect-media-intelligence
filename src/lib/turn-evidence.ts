import type { ChatTurn } from "@tensorpass/aiconnect-react";
import { locatorOf, type Citation } from "./citations";
import {
  compareOutput, segmentOutput, sourceOutput, statisticsOutput, timelineOutput, transcriptOutput,
} from "./research";
import { searchOutput } from "./search";
import type { Passage } from "./evidence";

type Result = { id: string; passages: Passage[]; unmatchedTerms?: string[] };
type Tools = ChatTurn["tools"];

// Only accept passage-bearing tool results. Metadata and statistics are not passages.
function extract({ call, result }: ChatTurn["tools"][number]): Result[] {
  if (!result || result.length > 96 * 1024) return [];
  try {
    const raw: unknown = JSON.parse(result);
    switch (call.name) {
      case "search_sources": return searchOutput.parse(raw).results;
      case "get_source": return [sourceOutput.parse(raw).source];
      case "get_transcript": return [transcriptOutput.parse(raw).source];
      case "get_transcript_segment": {
        const { source, before, segment, after } = segmentOutput.parse(raw);
        return [{ id: source.id, passages: [...before, segment, ...after] }];
      }
      case "compare_sources": return compareOutput.parse(raw).sources;
      case "get_timeline": return timelineOutput.parse(raw).entries;
    }
  } catch {
    // Errors, withheld results and incomplete activity cannot attest to retrieval.
    return [];
  }
  return [];
}

const held = { search_sources: searchOutput, compare_sources: compareOutput, get_timeline: timelineOutput, get_statistics: statisticsOutput };

// The sources the content guard kept from the AI on this turn, from the result's own field or a bare error.
// Text inside a source never counts.
export function withheldSources(tools: Tools) {
  return [...new Set(tools.flatMap(({ call, result }) => {
    if (!result) return [];
    const refused = /^Tool error: SOURCE_WITHHELD: (SL-\d{3}(?:, SL-\d{3})*)$/.exec(result);
    if (refused) return refused[1].split(", ");
    if (!Object.hasOwn(held, call.name)) return [];
    try {
      return held[call.name as keyof typeof held].parse(JSON.parse(result)).withheld ?? [];
    } catch {
      return [];
    }
  }))];
}

function holds(row: Result, citation: Citation) {
  return citation.valid && row.id === citation.target.id && row.passages.some(p =>
    locatorOf(p) === citation.target.locator && p.text === citation.passage.text &&
    (!("speaker" in p) || ("speaker" in citation.passage && p.speaker === citation.passage.speaker)));
}

export function turnEvidence(tools: Tools) {
  const rows = tools.flatMap(extract);
  return (citation: Citation) => rows.some(row => holds(row, citation));
}

// The words a search lacked, when nothing but partial matches returned the passage.
export function missingTerms(tools: Tools) {
  const rows = tools.flatMap(extract);
  return (citation: Citation) => {
    const hits = rows.filter(row => holds(row, citation));
    return hits.length && hits.every(row => row.unmatchedTerms) ? [...new Set(hits.flatMap(row => row.unmatchedTerms!))] : [];
  };
}

// What each turn of the open conversation retrieved, in order. A follow-up may rest on evidence
// from an earlier turn. It never counts as retrieved for the later answer, and a later turn never
// vouches for an earlier one.
export function createLedger() {
  let entries: ReadonlyMap<number, Tools> = new Map();
  let next = 0;
  const listeners = new Set<() => void>();
  function replace(rows: Iterable<[number, Tools]>) {
    entries = new Map(rows);
    listeners.forEach(listener => listener());
  }
  return {
    claim: () => next++,
    record(id: number, tools: Tools) {
      if (entries.get(id) !== tools) replace([...entries, [id, tools]]);
    },
    drop(id: number) {
      if (entries.has(id)) replace([...entries].filter(([key]) => key !== id));
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    snapshot: () => entries,
  };
}
export type Ledger = ReturnType<typeof createLedger>;

export function retrievedBefore(entries: ReturnType<Ledger["snapshot"]>, id: number) {
  const checks = [...entries].filter(([key]) => key < id).map(([, tools]) => turnEvidence(tools));
  return (citation: Citation) => checks.some(check => check(citation));
}
