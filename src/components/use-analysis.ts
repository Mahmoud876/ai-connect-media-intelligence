import { answeringState } from "@tensorpass/aiconnect";
import { useAiChat, useAiConnect } from "@tensorpass/aiconnect-react";
import { useCallback, useEffect, useState } from "react";
import {
  analysisInstructions, analysisLimitMs, analysisPrompt, readOutcome, slowAfterMs, type Language, type Outcome,
} from "@/lib/analysis";
import { guards, toolLabels, type ToolName } from "@/lib/policy";
import { scopedTools } from "@/lib/scoped-tools";
import { scopeValue } from "@/lib/scope";
import type { Report } from "@/lib/report";
import type { Source } from "@/lib/source";

export type Run = {
  id: number;
  language: Language; provider: Report["provider"]; finished: boolean; slow?: boolean; expired?: boolean; outcome?: Outcome;
};
export type Answer = Omit<Run, "outcome"> & { outcome: Extract<Outcome, { status: "ready" | "incomplete" }> };

// One generation at a time on the visitor's own account, through the SDK's chat hook. The hook brings the
// tool loop, guards, stop and failure messages. The caller remounts this for every new set of sources,
// which cancels a running generation and binds the tools to the new scope.
export function useAnalysis(sources: Source[]) {
  const { client, openPicker } = useAiConnect();
  const [tools] = useState(() => scopedTools(scopeValue("selected", sources.map(row => row.id))));
  // The SDK keys tab history by the instructions. A fresh label never restores an earlier run.
  const [session] = useState(() => typeof window === "undefined" ? "" :
    crypto.getRandomValues(new Uint32Array(4)).join("-"));
  const chat = useAiChat({ system: `${analysisInstructions} Session: ${session}.`, tools, guards, toolImages: false });
  const [run, setRun] = useState<Run | null>(null);
  // The last complete analysis stays until another complete one replaces it. A failed or incomplete retry
  // costs nothing. The last incomplete answer is kept apart, so nothing it found disappears unseen.
  const [ready, setReady] = useState<Answer | null>(null);
  const [partial, setPartial] = useState<Answer | null>(null);
  const turn = chat.turns.at(-1);
  const active = run && !run.finished ? run.id : null;
  const { stop: abort } = chat;

  // Ends the run on screen at once, even if the connection to the provider does not react to the stop.
  const stop = useCallback((expired = false) => {
    abort();
    setRun(current => current && !current.finished ? { ...current, expired, finished: true } : current);
  }, [abort]);

  // The SDK has no limit on a whole answer. A run that passes this one is stopped and never repeated by itself.
  useEffect(() => {
    if (active === null) return;
    const slow = setTimeout(() => setRun(current => current && { ...current, slow: true }), slowAfterMs);
    const limit = setTimeout(() => stop(true), analysisLimitMs);
    return () => { clearTimeout(slow); clearTimeout(limit); };
  }, [active, stop]);

  if (run?.finished && !run.outcome) {
    const read = readOutcome(turn, chat.error, sources, run.language);
    const outcome: Outcome = run.expired && read.status === "stopped" ? { status: "expired" } : read;
    setRun({ ...run, outcome });
    if (outcome.status === "ready") {
      setReady({ ...run, outcome });
      setPartial(null);
    } else if (outcome.status === "incomplete") setPartial({ ...run, outcome });
  }

  async function start(language: Language, again = false) {
    const connection = answeringState(client.state);
    if (!connection) return openPicker();
    chat.reset();
    const id = (run?.id ?? 0) + 1;
    const { providerName: name, model } = connection;
    setRun({ id, language, provider: model ? { name, model } : { name }, finished: false });
    await chat.send(analysisPrompt(sources.map(row => row.id), language, again));
    // A stopped run may end late, when another one is already on screen.
    setRun(current => current?.id === id ? { ...current, finished: true } : current);
  }

  const call = turn?.tools.findLast(row => row.result === null)?.call.name;
  return {
    run, ready, partial, start, stop: () => stop(), connected: chat.answering, running: !!run && !run.outcome,
    // Always the reader's own decision, since each try uses their account. In the language of the run that failed.
    retry: () => run && start(run.language, run.outcome?.status === "invalid"),
    activity: call ? toolLabels[call as ToolName] ?? "Reading sources" : turn?.answer ? "Writing the analysis" : "Waiting for the AI",
  };
}
