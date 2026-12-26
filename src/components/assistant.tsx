"use client";

import { useState, type ReactNode } from "react";
import { AiConnect } from "@tensorpass/aiconnect";
import { AiChatPanel, AiConnectProvider, useAiConnect } from "@tensorpass/aiconnect-react";
import { Sparkles } from "lucide-react";
import { guards, instructions } from "@/lib/policy";

export function AssistantProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new AiConnect({
    siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY || undefined,
  }));
  return <AiConnectProvider client={client} locale="en">{children}</AiConnectProvider>;
}

const statuses = {
  checking: "Checking AI…",
  noWallet: "Connect AI",
  connecting: "Connecting…",
  signingIn: "Signing in…",
  disconnected: "Connect AI",
  error: "Retry connection",
};

export function Assistant() {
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
      <button className="ask flex items-center justify-center gap-2" onClick={() => setOpen(!open)}
        aria-expanded={open} aria-haspopup="dialog">
        <Sparkles size={16} />Ask AI
      </button>
      <AiChatPanel
        mcp="/api/mcp"
        system={instructions}
        guards={guards}
        toolImages={false}
        attachments={{ files: false, images: false, voice: false }}
        open={open}
        onOpenChange={setOpen}
        hideLauncher
        title="Research assistant"
        intro="Ask about the sample library"
        footer={<span>Check AI answers against the synthetic sources.</span>}
        placeholder="Ask about a source or topic…"
        suggestions={["How many coastal rail stations opened?", "What do sources report about noon output?", "ماذا تقول المصادر عن استهلاك المياه؟"]}
        toolLabels={{ search_sources: "Searching sources" }}
        credit
      />
    </>
  );
}
