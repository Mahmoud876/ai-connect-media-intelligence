"use client";

import { Crash } from "@/components/recovery";
import "./globals.css";

// Replaces the whole document when the layout itself fails.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return <html lang="en"><body><title>Something went wrong · SignalLens</title><Crash retry={reset} /></body></html>;
}
