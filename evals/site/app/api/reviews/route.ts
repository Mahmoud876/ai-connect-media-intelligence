import { z } from "zod";
import { decide, decisionSchema } from "../../../../lib/review";
import { loadRun } from "../../../../lib/run-store";
import { runId } from "../../../../lib/schema";
import { rejectOrigin } from "../../../same-origin";
import { version } from "../../../version";

export const dynamic = "force-dynamic";
const input = z.strictObject({ run: runId, decision: decisionSchema });

// Who reviewed is decided here and never by the page: decisions on this page are a person's, or a test's.
export async function POST(request: Request) {
  const rejected = rejectOrigin(request);
  if (rejected) return rejected;
  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "The decision is not complete" }, { status: 400 });
  const { kind, runs, reviews } = version();
  try {
    const run = await loadRun(runs, body.data.run);
    if (!run) return Response.json({ error: "There is no such run" }, { status: 404 });
    decide(reviews, run, body.data.decision, kind === "scripted" ? "scripted" : "human");
    return Response.json({ saved: true });
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message.slice(0, 500) : "Could not save the decision" }, { status: 409 });
  }
}
