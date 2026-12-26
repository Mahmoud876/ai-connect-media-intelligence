"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  ArrowDownUp, Bookmark, ChevronRight, CircleHelp, Database, Droplets, Library, ListFilter,
  Menu, Moon, PanelLeft, Search, SearchX, Sun, TrainFront, X, type LucideIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { kinds, topics, type Source } from "@/lib/source";
import { matchSource } from "@/lib/search";
import { Assistant, AssistantProvider } from "./assistant";
import { Reader, mediaIcons } from "./reader";
import { ChoiceMenu, dateOf, IconButton, Illustration } from "./ui";

const topicIcons = { "Coastal rail": TrainFront, "Solar energy": Sun, "Water supply": Droplets };
const formats = { Article: "Articles", "Video transcript": "Video transcripts", Document: "Documents" };
const languages = ["All languages", "English", "Arabic"] as const;
const orders = ["Newest first", "Oldest first"] as const;
type View = "All sources" | "Saved" | Source["kind"] | Source["topic"];

function Navigation({ sources, view, choose, saved }: {
  sources: Source[]; view: View; choose: (next: View) => void; saved: string[];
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
              <p>Press <kbd>/</kbd> to search within a view by keyword or source ID. Save sources for this page session or copy a reference from the reader.</p>
              <p>Ask AI searches the whole library using TensorPass AI Connect. Your provider receives your questions and tool results. Avoid sensitive information and check claims against the source IDs.</p>
              <Dialog.Close className="ask">Got it</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </nav>
  );
}

export function Workspace({ sources }: { sources: Source[] }) {
  const [view, setView] = useState<View>("All sources");
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState<typeof languages[number]>("All languages");
  const [order, setOrder] = useState<typeof orders[number]>("Newest first");
  const [saved, setSaved] = useState<string[]>([]);
  const [selected, setSelected] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [reading, setReading] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const filtered = sources.filter(source =>
    (view === "All sources" || view === source.kind || view === source.topic ||
      (view === "Saved" && saved.includes(source.id))) &&
    (language === "All languages" || source.language === (language === "Arabic" ? "ar" : "en")) &&
    (!query || matchSource(source, query)),
  );
  if (order === "Oldest first") filtered.reverse();
  const current = filtered.find(row => row.id === selected) ?? filtered[0];
  const label = kinds.find(kind => kind === view);

  function choose(next: View) {
    setView(next);
    setQuery("");
    setLanguage("All languages");
    setSelected("");
    setDrawer(false);
    setReading(false);
    setExpanded(false);
    list.current?.scrollTo(0, 0);
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey ||
          event.target instanceof HTMLElement && (event.target.isContentEditable ||
          event.target.closest("input, textarea, [role=dialog], [role=menu]"))) return;
      event.preventDefault();
      setExpanded(false);
      setReading(false);
      requestAnimationFrame(() => field.current?.focus());
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const nav = <Navigation sources={sources} saved={saved} view={view} choose={choose} />;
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
                className="ml-auto collapse-nav" onClick={() => setCollapsed(!collapsed)} />
            </div>
            <div className="path flex items-center gap-3">Workspace<ChevronRight size={14} /><b>Source library</b></div>
            <div className="ml-auto flex items-center gap-3"><Assistant /></div>
          </header>
          <div className="panes flex min-h-0 flex-1">
            <aside>{nav}</aside>
            <section className="sources flex min-h-0 flex-col" aria-label="Source list">
              <div className="tools">
                <div className="flex items-center">
                  <h2>{label ? formats[label] : view}</h2>
                  <span className="count" aria-live="polite">{filtered.length}</span>
                  <div className="ml-auto flex">
                    <ChoiceMenu icon={ArrowDownUp} label="Sort sources" options={orders} value={order}
                      onChange={value => { setOrder(value); setSelected(""); list.current?.scrollTo(0, 0); }} active={order !== orders[0]} />
                    <ChoiceMenu icon={ListFilter} label="Filter by language" options={languages} value={language}
                      onChange={value => { setLanguage(value); setSelected(""); }} active={language !== languages[0]} />
                  </div>
                </div>
                <div className="search flex items-center gap-2">
                  <Search size={16} />
                  <input ref={field} dir="auto" className="min-w-0 flex-1" placeholder="Search sources…" aria-label="Search sources"
                    value={query} maxLength={100} onChange={event => { setQuery(event.target.value); setSelected(""); }} />
                  {query ? <IconButton icon={X} label="Clear search" onClick={() => setQuery("")} /> : <kbd>/</kbd>}
                </div>
              </div>
              <div className="min-h-0 overflow-y-auto" ref={list}>
                {filtered.map(source => {
                  const Icon = mediaIcons[source.kind];
                  return (
                    <button className="entry" key={source.id} aria-current={source.id === current.id}
                      onClick={() => { setSelected(source.id); setReading(true); }}>
                      <div className="meta flex items-center gap-2">
                        <Icon size={14} /><span>{source.kind}</span>·<time dateTime={source.date}>{dateOf(source)}</time>
                        {saved.includes(source.id) && <Bookmark className="ml-auto" size={13} fill="currentColor" />}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1" lang={source.language}>
                          <h3 dir="auto">{source.title}</h3>
                          <div className="outlet"><bdi>{source.publisher}</bdi><span>{source.language.toUpperCase()}</span></div>
                        </div>
                        <Illustration index={source.illustration} />
                      </div>
                    </button>
                  );
                })}
                {!current && (
                  <div className="empty">
                    <SearchX size={24} />
                    {view === "Saved" && !saved.length ? "Save a source to find it here." : "No matching sources."}
                    <button onClick={() => choose("All sources")}>Show all sources</button>
                  </div>
                )}
              </div>
            </section>
            {current && <Reader key={current.id} source={current} saved={saved.includes(current.id)}
              save={() => setSaved(ids => ids.includes(current.id) ? ids.filter(id => id !== current.id) : [...ids, current.id])}
              expanded={expanded} expand={() => { setExpanded(!expanded); setReading(true); }}
              back={() => { setReading(false); setExpanded(false); }} />}
          </div>
        </div>
      </Tooltip.Provider>
    </AssistantProvider>
  );
}
