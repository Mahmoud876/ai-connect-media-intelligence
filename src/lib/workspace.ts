import { z } from "zod";
import { kinds, topics, type Source } from "./source";
import { rankedSources } from "./search";

export const languageChoices = ["All languages", "English", "Arabic"] as const;
export const orders = ["Newest first", "Oldest first"] as const;
export const searchOrders = ["Best match", ...orders] as const;
export const workspaceKey = "signallens.workspace.v1";

const navigation = z.object({
  screen: z.enum(["library", "compare", "reports"]).catch("library"),
  report: z.string().max(80).catch(""),
  view: z.enum(["All sources", "Saved", "Selected", ...kinds, ...topics]).catch("All sources"),
  language: z.enum(languageChoices).catch("All languages"),
  query: z.string().max(100).catch(""),
  searchOrder: z.enum(searchOrders).catch("Best match"),
  order: z.enum(orders).catch("Newest first"),
  active: z.string().max(6).catch(""),
  reading: z.boolean().catch(false),
  expanded: z.boolean().catch(false),
});

const ids = z.array(z.string().max(6)).max(1000).catch([]);
const workspace = navigation.extend({
  saved: ids,
  selected: ids,
  comparing: ids,
  collapsed: z.boolean().catch(false),
  welcome: z.boolean().catch(true),
});

export type WorkspaceState = z.infer<typeof workspace>;
export type View = WorkspaceState["view"];
export type Screen = WorkspaceState["screen"];
export const initialState = workspace.parse({});

export function visibleSources(sources: Source[], state: WorkspaceState) {
  const { view, saved, selected, language, query } = state;
  const rows = sources.filter(source =>
    (view === "All sources" || view === source.kind || view === source.topic ||
      (view === "Saved" && saved.includes(source.id)) ||
      (view === "Selected" && selected.includes(source.id))) &&
    (language === "All languages" || source.language === (language === "Arabic" ? "ar" : "en")),
  );
  const order = query.trim() ? state.searchOrder : state.order;
  // The list cannot say which words are missing, so it keeps to complete matches.
  const matches = query.trim() ? rankedSources(rows, query)
    .filter(item => item.result.matchedBy !== "partial_terms").map(item => item.source) : rows;
  if (order === "Best match") return matches;
  return matches.sort((a, b) => (order === "Oldest first" ? 1 : -1) * a.date.localeCompare(b.date) ||
    a.id.localeCompare(b.id));
}

export function restoreWorkspace(raw: string | null, sources: Source[]): WorkspaceState {
  if (!raw) return initialState;
  try {
    const parsed = workspace.parse(JSON.parse(raw));
    const known = new Set(sources.map(row => row.id));
    const clean = (values: string[]) => [...new Set(values)].filter(id => known.has(id));
    return {
      ...parsed, saved: clean(parsed.saved), selected: clean(parsed.selected),
      comparing: clean(parsed.comparing),
      active: known.has(parsed.active) ? parsed.active : "",
    };
  } catch {
    return initialState;
  }
}

export function resolveLink(state: WorkspaceState, sources: Source[], id: string | null) {
  if (id === null) return state;
  if (!sources.some(row => row.id === id)) {
    return { ...state, screen: "library" as const, reading: false, expanded: false };
  }
  // A shared link must open even when a local search would hide the source.
  const visible = visibleSources(sources, state).some(row => row.id === id);
  const filters = visible ? {} : { view: "All sources" as const, query: "", language: languageChoices[0] };
  return { ...state, ...filters, screen: "library" as const, active: id, reading: true };
}

export function historySnapshot(state: WorkspaceState) {
  return navigation.parse(state);
}

export function sourceLink(base: string, id: string) {
  const url = new URL(base);
  url.hash = "";
  url.search = "";
  url.searchParams.set("source", id);
  return url.href;
}

export function toggleGroup(existing: string[], group: string[]) {
  if (group.every(id => existing.includes(id))) return existing.filter(id => !group.includes(id));
  return [...new Set([...existing, ...group])];
}
