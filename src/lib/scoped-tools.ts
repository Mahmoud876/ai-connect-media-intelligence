import { McpToolSource } from "@tensorpass/aiconnect";
import { z } from "zod";
import { scopeHeader } from "./scope";

// The tools read a small local library, so a request that takes longer has been lost.
const requestLimitMs = 15_000;

const id = z.union([z.string(), z.number()]);
const messageSchema = z.object({ id: id.optional(), method: z.string(), params: z.object({ requestId: id.optional() }).optional() });

function messageOf(body: unknown) {
  try {
    return messageSchema.safeParse(JSON.parse(String(body))).data;
  } catch {
    return undefined;
  }
}

// A tool source is immutable for the lifetime of one scoped conversation.
// Preserve the SDK request headers, transport options and cancellation signal.
export function scopedTools(scope: string, request: typeof fetch = globalThis.fetch, base?: string, limit = requestLimitMs) {
  const path = "/api/mcp?scoped=1";
  const running = new Map<string | number, AbortController>();
  return new McpToolSource(base ? new URL(path, base) : path, "SignalLens", {
    announce: false,
    async fetch(url, init) {
      const headers = new Headers(init?.headers);
      headers.set(scopeHeader, scope);
      const message = messageOf(init?.body);
      // The SDK reports the reader's stop to the server as a message of its own. End the request it names as well.
      const cancelled = message?.method === "notifications/cancelled" ? message.params?.requestId : undefined;
      if (cancelled !== undefined) running.get(cancelled)?.abort();

      const stopped = new AbortController();
      const outer = init?.signal;
      if (outer?.aborted) stopped.abort(outer.reason);
      else outer?.addEventListener("abort", () => stopped.abort(outer.reason), { once: true });
      if (message?.id !== undefined) running.set(message.id, stopped);

      function send() {
        const attempt = new AbortController();
        const end = () => attempt.abort(stopped.signal.reason);
        if (stopped.signal.aborted) end();
        else stopped.signal.addEventListener("abort", end, { once: true });
        // The limit keeps running after the headers arrive, so a body that stalls ends too.
        setTimeout(() => attempt.abort(new Error("The source library did not answer in time.")), limit);
        return request(url, { ...init, headers, signal: attempt.signal });
      }
      try {
        return await send();
      } catch (cause) {
        // Every tool only reads, so one more try is safe. An answer that refuses the request is not repeated.
        if (stopped.signal.aborted) throw cause;
        return await send();
      } finally {
        if (message?.id !== undefined) running.delete(message.id);
      }
    },
  });
}
