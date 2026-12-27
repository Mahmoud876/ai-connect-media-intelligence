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

// One try, from the first byte sent to the last byte read. The headers can arrive long before the body, so the try is
// over only when the body is. Whatever ends it, its timer and its listener go with it.
async function once(request: typeof fetch, url: RequestInfo | URL, init: RequestInit, stopped: AbortSignal, limit: number) {
  stopped.throwIfAborted();
  const attempt = new AbortController();
  const stop = () => attempt.abort(stopped.reason);
  stopped.addEventListener("abort", stop);
  const timer = setTimeout(() => attempt.abort(new Error("The source library did not answer in time.")), limit);
  // Ends the wait even when the connection does not react to the signal.
  const ended = new Promise<never>((_, reject) => attempt.signal.addEventListener("abort", () => reject(attempt.signal.reason), { once: true }));
  async function read() {
    const response = await request(url, { ...init, signal: attempt.signal });
    // Reading a copy keeps the original response, with its address and type, for the SDK. The answers are small.
    await response.clone().arrayBuffer();
    return response;
  }
  try {
    return await Promise.race([read(), ended]);
  } finally {
    clearTimeout(timer);
    stopped.removeEventListener("abort", stop);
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
      const stop = () => stopped.abort(outer?.reason);
      if (outer?.aborted) stop();
      else outer?.addEventListener("abort", stop);
      if (message?.id !== undefined) running.set(message.id, stopped);
      const send = () => once(request, url, { ...init, headers }, stopped.signal, limit);
      try {
        return await send();
      } catch (cause) {
        // Every tool only reads, so one more try is safe. An answer that refuses the request is not repeated,
        // and neither is anything the reader has stopped.
        if (stopped.signal.aborted || cancelled !== undefined) throw cause;
        return await send();
      } finally {
        outer?.removeEventListener("abort", stop);
        if (message?.id !== undefined) running.delete(message.id);
      }
    },
  });
}
