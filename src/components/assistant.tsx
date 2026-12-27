"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AiConnect } from "@tensorpass/aiconnect";
import { AiChatPanel, AiConnectProvider, useAiConnect } from "@tensorpass/aiconnect-react";
import { Sparkles } from "lucide-react";
import { guards, instructions, replyLanguage, researchQuestions, toolLabels } from "@/lib/policy";
import { scopeNames, scopeValue, type Mode } from "@/lib/scope";
import { scopedTools } from "@/lib/scoped-tools";
import { statisticsOutput } from "@/lib/research";
import { AnswerReferences, CitationLookup } from "./citations";
import type { PassageTarget } from "@/lib/citations";
import { createLedger } from "@/lib/turn-evidence";
import type { Source } from "@/lib/source";

export function AssistantProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new AiConnect({
    siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY || undefined,
  }));
  return <AiConnectProvider client={client} locale="en">{children}</AiConnectProvider>;
}

const unverified = "Could not verify sources";
const statuses = {
  checking: "Checking AI…",
  noWallet: "Connect AI",
  connecting: "Connecting…",
  signingIn: "Signing in…",
  disconnected: "Connect AI",
  error: "Retry connection",
};

type ScopeControls = {
  mode: Mode;
  setMode: (mode: Mode) => void;
  selected: string[];
  current?: string;
};

function ScopePicker({ mode, setMode, selected, current }: ScopeControls) {
  return (
    <label className="scope-picker">
      <span>Research scope</span>
      <select value={mode} onChange={event => setMode(event.target.value as Mode)}
        aria-label="Research scope" title="Changing scope starts a fresh chat">
        <option value="library">{scopeNames.library}</option>
        <option value="selected">{scopeNames.selected} ({selected.length})</option>
        <option value="current">{scopeNames.current}{current ? " · " + current : ""}</option>
      </select>
    </label>
  );
}

type PanelProps = ScopeControls & {
  onEvidence: (target: PassageTarget) => void;
  scope: string;
  rows: Source[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function ResearchPanel({ onEvidence, scope, rows, open, onOpenChange, ...controls }: PanelProps) {
  const [tools] = useState(() => scopedTools(scope));
  // AI Connect keys tab history by panel variant and system instructions.
  // A fresh panel must not restore a previous session, even with identical IDs.
  const [session] = useState(() => typeof window === "undefined" ? "" :
    crypto.getRandomValues(new Uint32Array(4)).join("-"));
  const [ledger] = useState(createLedger);
  const [status, setStatus] = useState("Checking sources…");
  const [attempt, setAttempt] = useState(0);
  const failed = status === unverified;
  const ids = rows.map(row => row.id);
  const bilingual = new Set(rows.map(row => row.language)).size > 1;
  const expected = ids.join(",");
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function checkInventory() {
      try {
        await tools.listTools({ signal });
        const raw = await tools.callTool("get_statistics", {}, { signal });
        if (signal.aborted) return;
        if (typeof raw !== "string") throw new Error("Unexpected tool response");
        const result = statisticsOutput.parse(JSON.parse(raw));
        const listed = [...result.sources.map(row => row.id), ...result.withheld ?? []];
        if (listed.sort().join() !== expected.split(",").sort().join() || result.total !== listed.length) {
          throw new Error("Scope mismatch");
        }
        setStatus(result.total === 1 ? "1 source" : `${result.total} sources`);
      } catch {
        if (!signal.aborted) setStatus(unverified);
      }
    }
    const timer = window.setTimeout(checkInventory, 150);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, expected, tools, attempt]);

  function navigate(target: PassageTarget) {
    if (!rows.some(row => row.id === target.id)) return;
    if (window.matchMedia("(max-width: 840px)").matches) onOpenChange(false);
    onEvidence(target);
  }

  const empty = controls.mode === "selected" ? "Select sources in the library to begin." : "Open a source to begin.";
  return (
    <AiChatPanel
      tools={tools}
      system={`${instructions} Scope: ${scope}. Session: ${session}. If the scope is empty, say no sources are available. ${replyLanguage}`}
      guards={guards}
      toolImages={false}
      attachments={{ files: false, images: false, voice: false }}
      open={open}
      onOpenChange={onOpenChange}
      hideLauncher
      title="Research assistant"
      intro={ids.length ? "Ask about the sample library" : empty}
      renderToolResults={turn => <AnswerReferences turn={turn} rows={rows} navigate={navigate} ledger={ledger} />}
      footer={
        <div className="scope-controls">
          <ScopePicker {...controls} />
          <CitationLookup rows={rows} navigate={navigate} />
          <span role="status">{status}</span> {failed && <button type="button"
            onClick={() => { setStatus("Checking sources…"); setAttempt(attempt + 1); }}>Check again</button>}· Changing scope starts a new chat.
        </div>
      }
      placeholder={ids.length ? "Ask about a source or topic…" : "No sources in scope"}
      suggestions={researchQuestions(controls.mode, ids, bilingual)}
      toolLabels={toolLabels}
      credit
    />
  );
}

export function Assistant({ sources, selected, current, onEvidence }: {
  onEvidence: PanelProps["onEvidence"]; sources: Source[]; selected: string[]; current?: string }) {
  const [mode, setMode] = useState<Mode>("library");
  const scope = scopeValue(mode, selected, current);
  const rows = mode === "library" ? sources : sources.filter(row =>
    mode === "current" ? row.id === current : selected.includes(row.id));
  const controls = { mode, setMode, selected, current };
  const [open, setOpen] = useState(false);
  const { state, openPicker } = useAiConnect();
  const connected = state.status === "connected";
  return (
    <>
      <button className="connection flex items-center gap-2" onClick={openPicker}
        title="Manage AI connection" aria-live="polite">
        <span className={connected ? "dot online" : "dot"} />
        {connected ? state.providerName : statuses[state.status]}
      </button>
      {!open && <div className="scope-header"><ScopePicker {...controls} /></div>}
      <button className="ask flex items-center justify-center gap-2" onClick={() => setOpen(!open)}
        aria-expanded={open} aria-haspopup="dialog">
        <Sparkles size={16} />Ask AI
      </button>
      <ResearchPanel key={scope} onEvidence={onEvidence} scope={scope} rows={rows} open={open} onOpenChange={setOpen} {...controls} />
    </>
  );
}
