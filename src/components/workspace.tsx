"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  Bookmark, ChevronRight, CircleHelp, Database, Droplets, Library, ListChecks,
  Menu, Moon, PanelLeft, Sun, TrainFront, X, type LucideIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useState } from "react";
import { kinds, topics, type Source } from "@/lib/source";
import { toggleGroup, type View } from "@/lib/workspace";
import { Assistant, AssistantProvider } from "./assistant";
import { Reader, mediaIcons } from "./reader";
import { SourceList } from "./source-list";
import { IconButton } from "./ui";
import { useWorkspace } from "./use-workspace";

const topicIcons = { "Coastal rail": TrainFront, "Solar energy": Sun, "Water supply": Droplets };
const formats = { Article: "Articles", "Video transcript": "Video transcripts", Document: "Documents" };
function Navigation({ sources, view, choose, saved, selected }: {
  sources: Source[]; view: View; choose: (next: View) => void; saved: string[]; selected: string[];
}) {
  const { resolvedTheme, setTheme } = useTheme();
  function item(key: View, Icon: LucideIcon, count?: number, label: string = key) {
    return (
      <button key={key} aria-current={view === key ? "page" : undefined} onClick={() => choose(key)}>
        <Icon size={17} />{label}<span className="ml-auto tabular-nums">{count}</span>
      </button>
    );
  }
  return (
    <nav className="flex h-full flex-col overflow-y-auto" aria-label="Library navigation">
      <h2>Library</h2>
      {item("All sources", Library, sources.length)}
      {item("Saved", Bookmark, saved.length)}
      {item("Selected", ListChecks, selected.length)}
      <h2>Source type</h2>
      {kinds.map(kind => item(kind, mediaIcons[kind], sources.filter(row => row.kind === kind).length, formats[kind]))}
      <h2>Topics</h2>
      {topics.map(topic => item(topic, topicIcons[topic]))}
      <div className="mt-auto pt-8">
        <div className="sample flex items-center gap-2"><Database size={15} />Synthetic data</div>
        <button onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <span className="light-only"><Moon size={17} />Dark mode</span>
          <span className="dark-only"><Sun size={17} />Light mode</span>
        </button>
        <Dialog.Root>
          <Dialog.Trigger asChild><button><CircleHelp size={17} />Workspace guide</button></Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="shade" />
            <Dialog.Content className="guide">
              <Dialog.Title>Workspace guide</Dialog.Title>
              <Dialog.Description>All reporting, outlets and illustrations here are fictional.</Dialog.Description>
              <p>Press <kbd>/</kbd> to search within a view by keyword or source ID. Use ↑ and ↓ to move between sources, <kbd>Enter</kbd> to open one and <kbd>X</kbd> to toggle its checkbox. Press <kbd>Esc</kbd> to leave the reader or clear a search.</p>
              <p>Checked sources stay selected across filters. Save the selection or open Selected to review it. This browser remembers your workspace. Copy a source link to share just that item.</p>
              <p>In Ask AI, choose the entire library, checked sources or the current source. Changing scope or its source IDs starts a new chat. Your provider receives your questions and tool results. Open a checked reference to inspect the original passage. A matching reference does not prove a claim.</p>
              <Dialog.Close className="ask">Got it</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </nav>
  );
}

export function Workspace({ sources }: { sources: Source[] }) {
  const { state, apply, current, filtered, open, target, warning, dismiss } = useWorkspace(sources);
  const { view, saved, selected, collapsed, expanded, reading } = state;
  const [drawer, setDrawer] = useState(false);

  function choose(view: View) {
    apply({ view, query: "", language: "All languages", active: "", reading: false, expanded: false });
    setDrawer(false);
  }

  const back = useCallback(() => {
    apply({ reading: false, expanded: false });
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(".entry[aria-current=true]")?.focus());
  }, [apply]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey ||
          document.querySelector("[role=dialog]:not([hidden]), [role=menu]") ||
          event.target instanceof HTMLElement && (event.target.isContentEditable ||
          event.target.closest("input, textarea, select"))) return;
      if (event.key === "/") {
        event.preventDefault();
        apply({ expanded: false, reading: false });
        requestAnimationFrame(() => document.getElementById("source-search")?.focus());
      } else if (event.key === "Escape" && (reading || expanded)) {
        back();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [apply, back, reading, expanded]);

  useEffect(() => {
    if (reading) {
      document.querySelector(".entry[aria-current=true]")?.scrollIntoView({ block: "nearest" });
      if (!document.querySelector<HTMLElement>(".sources")?.offsetWidth) {
        document.querySelector<HTMLElement>(".reader")?.focus();
      }
    }
  }, [current, reading]);

  const nav = <Navigation sources={sources} saved={saved} selected={selected} view={view} choose={choose} />;
  return (
    <AssistantProvider>
      <Tooltip.Provider delayDuration={350}>
        <div className="shell" data-collapsed={collapsed} data-reading={reading && !!current}
          data-expanded={expanded && !!current}>
          <header className="top flex items-center">
            <Dialog.Root open={drawer} onOpenChange={setDrawer}>
              <Dialog.Trigger asChild><IconButton label="Open navigation" icon={Menu} className="mobile-nav" /></Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="shade" />
                <Dialog.Content className="drawer" aria-describedby={undefined}>
                  <Dialog.Title className="sr-only">Navigation</Dialog.Title>
                  <Dialog.Close asChild><IconButton icon={X} label="Close navigation" /></Dialog.Close>
                  {nav}
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <div className="brand flex items-center gap-2">
              <span aria-hidden />SignalLens
              <IconButton label={collapsed ? "Show navigation" : "Hide navigation"} icon={PanelLeft}
                className="ml-auto collapse-nav" onClick={() => apply({ collapsed: !collapsed })} />
            </div>
            <div className="path flex items-center gap-3">Workspace<ChevronRight size={14} /><b>Source library</b></div>
            <div className="ml-auto flex items-center gap-3">
              <Assistant sources={sources} selected={selected} current={current?.id}
                onEvidence={passage => open(passage.id, passage)} />
            </div>
          </header>
          {warning && <div className="workspace-notice" role="status">{warning}
            <IconButton icon={X} label="Dismiss notice" onClick={dismiss} /></div>}
          <div className="panes flex min-h-0 flex-1">
            <aside>{nav}</aside>
            <SourceList key={view} state={state} apply={apply} rows={filtered} active={current?.id}
              open={open} reset={() => choose("All sources")} />
            {current && <Reader key={current.id} target={target} source={current} saved={saved.includes(current.id)}
              save={() => apply({ saved: toggleGroup(saved, [current.id]) })}
              selected={selected.includes(current.id)} select={() => apply({ selected: toggleGroup(selected, [current.id]) })}
              expanded={expanded} expand={() => apply({ expanded: !expanded, reading: true })} back={back} />}
          </div>
        </div>
      </Tooltip.Provider>
    </AssistantProvider>
  );
}
