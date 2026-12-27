import type { ReactNode } from "react";

// Shown in place of the workspace, so it must not depend on anything the workspace needs.
export function Recovery({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="recovery">
      <div className="brand flex items-center gap-2"><span aria-hidden />SignalLens</div>
      <h1>{title}</h1>
      {children}
    </main>
  );
}

export function Crash({ retry }: { retry: () => void }) {
  return (
    <Recovery title="Something went wrong">
      <p>This page could not be shown. Your selection and saved reports are still in this browser. An AI analysis without a report is lost.</p>
      <div>
        <button className="primary" onClick={retry}>Try again</button>
        {/* A source link always opens the library, even if another screen caused the failure. */}
        <button className="secondary" onClick={() => {
          // A full load on purpose: the state of this page is what failed.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          location.assign("/?source=SL-101");
        }}>Open the library</button>
      </div>
    </Recovery>
  );
}
