import { useCallback, useEffect, useRef, useState } from "react";

// A short message that clears itself. A new message starts its own full time, and leaving ends the timer.
export function useNotice(ms: number) {
  const [notice, setNotice] = useState("");
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const tell = useCallback((message: string) => {
    window.clearTimeout(timer.current);
    setNotice(message);
    timer.current = window.setTimeout(() => setNotice(""), ms);
  }, [ms]);
  return [notice, tell] as const;
}
