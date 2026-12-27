import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { ArrowDownUp, Bookmark, Check, GitCompareArrows, ListFilter, Search, SearchX, X } from "lucide-react";
import { maxSources, minSources } from "@/lib/analysis";
import { directionOf } from "@/lib/report-labels";
import type { Source } from "@/lib/source";
import { languageChoices, orders, searchOrders, toggleGroup, type WorkspaceState } from "@/lib/workspace";
import { mediaIcons } from "./reader";
import { ChoiceMenu, dateOf, IconButton, Illustration } from "./ui";

const formats = { Article: "Articles", "Video transcript": "Video transcripts", Document: "Documents" };

export function SourceList({ state, apply, rows, active, open, reset, compare, welcome }: {
  welcome?: ReactNode;
  compare: () => void;
  state: WorkspaceState;
  apply: (patch: Partial<WorkspaceState>) => void;
  rows: Source[];
  active?: string;
  open: (id: string) => void;
  reset: () => void;
}) {
  const { view, selected, saved, order, language, query } = state;
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const visible = rows.map(row => row.id);
  const count = visible.filter(id => selected.includes(id)).length;
  const allSaved = selected.every(id => saved.includes(id));
  const title = view in formats ? formats[view as keyof typeof formats] : view;

  function filter(patch: Partial<WorkspaceState>) {
    apply({ ...patch, active: "", reading: false, expanded: false });
    list.current?.scrollTo(0, 0);
  }

  function toggle(ids: string[]) {
    const next = toggleGroup(selected, ids);
    apply({ selected: next });
    if (view === "Selected" && ids.some(id => selected.includes(id))) {
      const index = visible.indexOf(ids[0]);
      requestAnimationFrame(() => {
        const items = list.current?.querySelectorAll<HTMLButtonElement>(".entry");
        (items?.[index] ?? items?.[index - 1] ?? field.current)?.focus();
      });
    }
  }

  function move(event: KeyboardEvent, index: number) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const keys: Record<string, number> = {
      ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: rows.length - 1,
    };
    if (event.key.toLowerCase() === "x" && !event.repeat) {
      toggle([rows[index].id]);
    } else if (Object.hasOwn(keys, event.key)) {
      event.preventDefault();
      list.current?.querySelectorAll<HTMLButtonElement>(".entry")[keys[event.key]]?.focus();
    }
  }

  return (
    <section className="sources flex min-h-0 flex-col" aria-label="Source list">
      <div className="tools">
        <div className="flex items-center">
          <h2>{title}</h2>
          <span className="count" aria-live="polite">{rows.length}</span>
          <div className="ml-auto flex items-center">
            <label className="tick" title="Select all visible sources">
              <input type="checkbox" aria-label="Select all visible sources" disabled={!rows.length}
                checked={count > 0 && count === rows.length}
                ref={node => { if (node) node.indeterminate = count > 0 && count < rows.length; }}
                onChange={() => toggle(visible)} />
            </label>
            {query.trim() ?
              <ChoiceMenu icon={ArrowDownUp} label="Sort sources" options={searchOrders} value={state.searchOrder}
                onChange={searchOrder => filter({ searchOrder })} active={state.searchOrder !== searchOrders[0]} /> :
              <ChoiceMenu icon={ArrowDownUp} label="Sort sources" options={orders} value={order}
                onChange={order => filter({ order })} active={order !== orders[0]} />}
            <ChoiceMenu icon={ListFilter} label="Filter by language" options={languageChoices} value={language}
              onChange={language => filter({ language })} active={language !== languageChoices[0]} />
          </div>
        </div>
        <div className="search flex items-center gap-2">
          <Search size={16} />
          <input ref={field} id="source-search" dir="auto" className="min-w-0 flex-1" placeholder="Search sources…"
            aria-keyshortcuts="/" aria-label="Search sources" value={query} maxLength={100}
            onKeyDown={event => {
              if (event.key === "Escape") filter({ query: "" });
              if (event.key === "ArrowDown") list.current?.querySelector<HTMLButtonElement>(".entry")?.focus();
            }}
            onChange={event => filter({ query: event.target.value })} />
          {query ? <IconButton icon={X} label="Clear search" onClick={() => { filter({ query: "" }); field.current?.focus(); }} /> : <kbd>/</kbd>}
        </div>
        {selected.length > 0 && (
          <div className="selection flex items-center" role="group" aria-label="Selection actions">
            <span aria-live="polite">{selected.length} selected{count < selected.length && ` · ${count} visible`}</span>
            <button className="ml-auto" onClick={compare} disabled={selected.length < minSources || selected.length > maxSources}
              title={`Compare ${minSources} to ${maxSources} sources`} aria-label="Compare selected sources">
              <GitCompareArrows size={14} />Compare
            </button>
            <button disabled={allSaved} aria-label={allSaved ? "Selection saved" : "Save selected sources"}
              onClick={() => apply({ saved: [...new Set([...saved, ...selected])] })}>
              {allSaved ? <Check size={14} /> : <Bookmark size={14} />}{allSaved ? "Saved" : "Save"}
            </button>
            <button aria-label="Clear selection" onClick={() => { apply({ selected: [] }); field.current?.focus(); }}>Clear</button>
          </div>
        )}
        {selected.length > 0 && selected.length < minSources && <p className="limit">Select one more source to compare.</p>}
        {selected.length > maxSources && <p className="limit">Compare up to {maxSources} sources at a time.</p>}
      </div>
      <div className="min-h-0 overflow-y-auto" ref={list}>
        {rows.map((source, index) => {
          const Icon = mediaIcons[source.kind];
          return (
            <div className="relative" key={source.id}>
              <button className="entry" aria-current={source.id === active} data-source={source.id}
                onKeyDown={event => move(event, index)} onClick={() => open(source.id)} aria-keyshortcuts="X">
                <div className="meta flex items-center gap-2">
                  <Icon size={14} /><span>{source.kind}</span>·<time dateTime={source.date}>{dateOf(source)}</time>
                  {saved.includes(source.id) && <Bookmark className="ml-auto" size={13} fill="currentColor" />}
                </div>
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1" lang={source.language}>
                    <h3 dir={directionOf(source.language)}>{source.title}</h3>
                    <div className="outlet"><bdi>{source.publisher}</bdi><span>{source.language.toUpperCase()}</span></div>
                  </div>
                  <Illustration index={source.illustration} />
                </div>
              </button>
              <label className="tick row-tick">
                <input type="checkbox" aria-label={`Select ${source.id} — ${source.title}`}
                  checked={selected.includes(source.id)} onChange={() => toggle([source.id])} />
              </label>
            </div>
          );
        })}
        {!rows.length && (
          <div className="empty" role="status">
            <SearchX size={24} />
            {view === "Saved" && !saved.length ? "Save a source to find it here." :
              view === "Selected" && !selected.length ? "Use the checkboxes to select sources." : "No matching sources."}
            <button onClick={reset}>Show all sources</button>
          </div>
        )}
      </div>
      {welcome}
    </section>
  );
}
