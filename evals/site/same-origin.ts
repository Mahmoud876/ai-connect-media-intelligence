// The same rule as the application's own route: a page of another site cannot use this one.
export function rejectOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  return origin && origin !== `${url.protocol}//${host}` ? Response.json({ error: "Origin rejected" }, { status: 403 }) : null;
}
