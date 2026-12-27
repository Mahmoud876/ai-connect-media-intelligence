import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { PassageTarget } from "@/lib/citations";
import type { Source } from "@/lib/source";
import {
  historySnapshot, initialState, resolveLink, restoreWorkspace, visibleSources, workspaceKey,
  type WorkspaceState,
} from "@/lib/workspace";

type Patch = Partial<WorkspaceState>;

function update(state: WorkspaceState | null, patch: Patch) {
  return { ...(state ?? initialState), ...patch };
}

export function useWorkspace(sources: Source[]) {
  const [loaded, dispatch] = useReducer(update, null);
  const [warning, setWarning] = useState("");
  const [target, setTarget] = useState<PassageTarget>();
  const apply = useCallback((patch: Patch) => {
    if (patch.active !== undefined || patch.reading === false) setTarget(undefined);
    dispatch(patch);
  }, []);
  const storageFailed = useRef(false);
  const state = loaded ?? initialState;
  const filtered = visibleSources(sources, state);
  const current = filtered.find(row => row.id === state.active) ?? filtered[0];

  useEffect(() => {
    function restore(event?: PopStateEvent) {
      let cached: string | null = null;
      if (!event) {
        try {
          cached = localStorage.getItem(workspaceKey);
        } catch {
          storageFailed.current = true;
          setWarning("Storage unavailable. Changes will last for this tab only.");
        }
      }
      const id = new URL(location.href).searchParams.get("source");
      if (id !== null && !sources.some(source => source.id === id)) {
        setWarning("Source not found. Showing your library instead.");
      }
      if (event) {
        // History owns navigation only. Never roll saved items or selections back.
        apply(historySnapshot(event.state?.signalLens ?? {}));
      } else {
        apply(resolveLink(restoreWorkspace(cached, sources), sources, id));
      }
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [apply, sources]);

  useEffect(() => {
    if (!loaded) return;
    const url = new URL(location.href);
    const snapshot = { ...loaded, active: current?.id ?? "", reading: !!current && loaded.reading,
      expanded: !!current && loaded.expanded };
    if (snapshot.reading && snapshot.screen === "library") url.searchParams.set("source", snapshot.active);
    else url.searchParams.delete("source");
    const navigation = historySnapshot(snapshot);
    if (url.href !== location.href || JSON.stringify(history.state?.signalLens) !== JSON.stringify(navigation)) {
      history.replaceState({ signalLens: navigation }, "", url);
    }
    if (storageFailed.current) return;
    try {
      localStorage.setItem(workspaceKey, JSON.stringify(snapshot));
    } catch {
      storageFailed.current = true;
      const timer = window.setTimeout(() => setWarning("Storage unavailable. Changes will last for this tab only."), 0);
      return () => window.clearTimeout(timer);
    }
  }, [loaded, current]);

  function open(id: string, passage?: PassageTarget) {
    const next = resolveLink(state, sources, id);
    setTarget(passage);
    const url = new URL(location.href);
    if (url.searchParams.get("source") !== id) {
      url.searchParams.set("source", id);
      history.pushState({ signalLens: historySnapshot(next) }, "", url);
    }
    dispatch(next);
  }

  // Screens get their own history entry, so Back leaves a comparison or a report.
  function go(patch: Pick<Patch, "screen" | "report" | "comparing" | "selected">) {
    // Whoever has seen another screen no longer needs the introduction.
    const next = { ...state, ...patch, welcome: state.welcome && patch.screen === "library" };
    const url = new URL(location.href);
    url.searchParams.delete("source");
    if (next.screen !== state.screen || next.report !== state.report) {
      history.pushState({ signalLens: historySnapshot(next) }, "", url);
    }
    setTarget(undefined);
    dispatch({ ...patch, welcome: next.welcome });
  }

  return {
    ready: !!loaded, go, state, apply, current, filtered, open, warning, dismiss: () => setWarning(""),
    target: state.screen === "library" && state.reading && current?.id === target?.id ? target : undefined,
  };
}
