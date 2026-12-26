import { McpToolSource } from "@tensorpass/aiconnect";
import { scopeHeader } from "./scope";

// A tool source is immutable for the lifetime of one scoped conversation.
// Preserve the SDK request headers, transport options and cancellation signal.
export function scopedTools(scope: string, request: typeof fetch = globalThis.fetch, base?: string) {
  const path = "/api/mcp?scoped=1";
  return new McpToolSource(base ? new URL(path, base) : path, "SignalLens", {
    announce: false,
    fetch(url, init) {
      const headers = new Headers(init?.headers);
      headers.set(scopeHeader, scope);
      return request(url, { ...init, headers });
    },
  });
}
