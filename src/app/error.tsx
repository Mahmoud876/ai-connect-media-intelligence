"use client";

import { Crash } from "@/components/recovery";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <Crash retry={reset} />;
}
