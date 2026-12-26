import type { ChatTurn } from "@tensorpass/aiconnect-react";
import { locatorOf, type Citation } from "./citations";
import { compareOutput, segmentOutput, sourceOutput, timelineOutput, transcriptOutput } from "./research";
import { searchOutput } from "./search";
import type { Passage } from "./evidence";

type Result = { id: string; passages: Passage[] };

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

export function turnEvidence(tools: ChatTurn["tools"]) {
  const rows = tools.flatMap(extract);
  return (citation: Citation) => citation.valid && rows.some(row =>
    row.id === citation.target.id && row.passages.some(p =>
      locatorOf(p) === citation.target.locator && p.text === citation.passage.text &&
      (!("speaker" in p) || ("speaker" in citation.passage && p.speaker === citation.passage.speaker))));
}
