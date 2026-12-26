import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createQuota, createServer } from "../../src/lib/mcp";
import { restrictSources, scopeHeader } from "../../src/lib/scope";
import type { Source } from "../../src/lib/source";

// The application's own tools over another list of sources. Only the evaluation page uses it, for the sources
// that carry instructions. Ordinary cases go through the application's real route.
export function serve(sources: Source[], limit = 90) {
  const consume = createQuota(limit, 60_000);
  return async function post(request: Request) {
    if (consume(Date.now())) return Response.json({ error: "Try again later" }, { status: 429 });
    const rows = restrictSources(sources, request.headers.get(scopeHeader));
    if (!rows) return Response.json({ error: "Invalid research scope" }, { status: 400 });
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, maxRequestBodySize: 16_384, enableJsonResponse: true });
    const server = createServer(rows);
    try {
      await server.connect(transport);
      return await transport.handleRequest(request);
    } finally {
      await server.close();
    }
  };
}
