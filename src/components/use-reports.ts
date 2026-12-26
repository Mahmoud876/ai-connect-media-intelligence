import { useSyncExternalStore } from "react";
import { createReportStore, noReports, reportsKey } from "@/lib/report-store";

export const reportStore = createReportStore(() => localStorage);

function subscribe(listener: () => void) {
  // Another tab may have made room or recovered the list, so held reports get another try.
  const follow = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(reportsKey)) reportStore.flush();
  };
  const leave = reportStore.subscribe(listener);
  window.addEventListener("storage", follow);
  return () => {
    leave();
    window.removeEventListener("storage", follow);
  };
}

export function useReports() {
  return useSyncExternalStore(subscribe, reportStore.snapshot, () => noReports);
}
