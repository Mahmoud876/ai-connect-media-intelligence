import { z } from "zod";
import { questionSets, setOf } from "../../../../lib/dataset";
import { loadRun, mismatch, saveResult } from "../../../../lib/run-store";
import { resultSchema, runId, runSchema } from "../../../../lib/schema";
import { rejectOrigin } from "../../../same-origin";
import { version } from "../../../version";

export const dynamic = "force-dynamic";
const input = z.strictObject({ id: runId, startedAt: runSchema.shape.startedAt, provider: runSchema.shape.provider, result: resultSchema });
const problem = (cause: unknown, status: number) =>
  Response.json({ error: cause instanceof Error ? cause.message.slice(0, 500) : "Could not use the run file" }, { status });

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const id = runId.safeParse(query.get("id"));
  const { hash } = questionSets[query.get("set") === "unseen" ? "unseen" : "original"];
  if (!id.success) return Response.json({ error: "Use small letters, digits, dots and hyphens in the name" }, { status: 400 });
  try {
    const { code, kind, runs } = version();
    const run = await loadRun(runs, id.data);
    return Response.json({
      done: run?.results.map(row => ({ case: row.case, status: row.turns.at(-1)!.status })) ?? [],
      provider: run?.provider ?? null, mismatch: run && mismatch(run, { code, kind, dataset: hash }),
    });
  } catch (cause) {
    return problem(cause, 409);
  }
}

// Whether a run is scripted, and which code and cases it used, is decided here and never by the page.
export async function POST(request: Request) {
  const rejected = rejectOrigin(request);
  if (rejected) return rejected;
  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "The result is not complete" }, { status: 400 });
  const { result, ...rest } = body.data;
  const { commit, code, kind, runs } = version();
  try {
    const run = await saveResult(runs, { ...rest, commit, code, kind, dataset: questionSets[setOf(result.case)].hash }, result);
    return Response.json({ done: run.results.length });
  } catch (cause) {
    return problem(cause, 409);
  }
}
