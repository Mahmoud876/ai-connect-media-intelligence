import { useEffect, useReducer, useRef, useState } from "react";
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
  const [loaded, apply] = useReducer(update, null);
  const [warning, setWarning] = useState("");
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
  }, [sources]);

  useEffect(() => {
    if (!loaded) return;
    const url = new URL(location.href);
    const snapshot = { ...loaded, active: current?.id ?? "", reading: !!current && loaded.reading,
      expanded: !!current && loaded.expanded };
    if (snapshot.reading) url.searchParams.set("source", snapshot.active);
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

  function open(id: string) {
    const url = new URL(location.href);
    if (url.searchParams.get("source") !== id) {
      url.searchParams.set("source", id);
      history.pushState({ signalLens: historySnapshot({ ...state, active: id, reading: true }) }, "", url);
    }
    apply({ active: id, reading: true });
  }

  return { state, apply, current, filtered, open, warning, dismiss: () => setWarning("") };
}
