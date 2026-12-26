import { answeringState } from "@tensorpass/aiconnect";
import { useAiChat, useAiConnect } from "@tensorpass/aiconnect-react";
import { useState } from "react";
import { analysisInstructions, analysisPrompt, readOutcome, type Language, type Outcome } from "@/lib/analysis";
import { guards, toolLabels, type ToolName } from "@/lib/policy";
import { scopedTools } from "@/lib/scoped-tools";
import { scopeValue } from "@/lib/scope";
import type { Report } from "@/lib/report";
import type { Source } from "@/lib/source";

export type Run = {
  language: Language; provider: Report["provider"]; finished: boolean; outcome?: Outcome;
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

  if (run?.finished && !run.outcome) {
    const outcome = readOutcome(turn, chat.error, sources, run.language);
    setRun({ ...run, outcome });
    if (outcome.status === "ready") {
      setReady({ ...run, outcome });
      setPartial(null);
    } else if (outcome.status === "incomplete") setPartial({ ...run, outcome });
  }

  async function start(language: Language) {
    const connection = answeringState(client.state);
    if (!connection) return openPicker();
    chat.reset();
    const { providerName: name, model } = connection;
    setRun({ language, provider: model ? { name, model } : { name }, finished: false });
    await chat.send(analysisPrompt(sources.map(row => row.id), language));
    setRun(current => current && { ...current, finished: true });
  }

  const call = turn?.tools.findLast(row => row.result === null)?.call.name;
  return {
    run, ready, partial, start, stop: chat.stop, connected: chat.answering, running: !!run && !run.outcome,
    activity: call ? toolLabels[call as ToolName] ?? "Reading sources" : turn?.answer ? "Writing the analysis" : "Waiting for the AI",
  };
}
