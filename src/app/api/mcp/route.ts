import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { library } from "../../../lib/library";
import { createQuota, createServer } from "../../../lib/mcp";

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

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    maxRequestBodySize: 16_384,
    enableJsonResponse: true,
  });
  const server = createServer(library);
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
