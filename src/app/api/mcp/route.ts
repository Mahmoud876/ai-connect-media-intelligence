import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { library } from "../../../lib/library";
import { createQuota, createServer } from "../../../lib/mcp";
import { restrictSources, scopeHeader } from "../../../lib/scope";

const consume = createQuota(90, 60_000);

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  if (origin && origin !== `${url.protocol}//${host}`) {
    return Response.json({ error: "Origin rejected" }, { status: 403 });
  }
  const seconds = consume(Date.now());
  if (seconds) {
    return Response.json({ error: "Try again later" }, {
      status: 429, headers: { "Retry-After": String(seconds) },
    });
  }

  const rawScope = request.headers.get(scopeHeader);
  // Keep standalone, unscoped MCP clients working. The panel always uses
  // ?scoped=1 so a proxy dropping its scope header fails closed.
  const sources = rawScope === null && !url.searchParams.has("scoped")
    ? library : restrictSources(library, rawScope);
  if (!sources) return Response.json({ error: "Invalid research scope" }, { status: 400 });

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    maxRequestBodySize: 16_384,
    enableJsonResponse: true,
  });
  const server = createServer(sources);
  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}

export function GET() {
  return Response.json({ error: "Use POST" }, { status: 405, headers: { Allow: "POST" } });
}
export const DELETE = GET;
