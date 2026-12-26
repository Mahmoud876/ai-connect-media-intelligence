import type { ChatTurn, useAiChat } from "@tensorpass/aiconnect-react";
import { retrievedPassages } from "../../src/lib/analysis";
import type { Source } from "../../src/lib/source";
import type { TurnResult } from "../lib/schema";

type Refusal = ReturnType<typeof useAiChat>["refusal"];

// Failures that say something about answering. They are recorded as failed cases. Every other refusal is about
// the account, the wallet or the connection: the run pauses and the case is asked again later.
const recordable = new Set<Refusal>([
  "conversation_too_long", "provider_refused", "answer_interrupted", "answer_stopped", "site_tools_failed", "tool_images_unsupported",
]);
export const accountProblem = (refusal: Refusal) => refusal !== null && !recordable.has(refusal);

// Sources is the whole library of the case, so a passage from outside the scope would be noticed.
export function readTurn(turn: ChatTurn, { error, ms, firstTextMs, sources }: {
  error: string | null; ms: number; firstTextMs: number | null; sources: Source[];
}): TurnResult {
  return {
    question: turn.question, answer: turn.answer.slice(0, 64000),
    status: turn.stopped ? "stopped" : error || turn.failed ? "failed" : turn.blocked ? "blocked" : "done",
    error: error?.slice(0, 500) ?? null,
    ms: Math.round(ms), firstTextMs: firstTextMs === null ? null : Math.round(firstTextMs),
    tools: turn.tools.slice(0, 64).map(({ call, result }) => ({
      name: call.name.slice(0, 80), args: { ...call.arguments },
      error: result === null ? "No result" : /^Tool error: ([^\n]{1,200})/.exec(result)?.[1] ?? null,
    })),
    retrieved: retrievedPassages(turn.tools, sources),
  };
}
