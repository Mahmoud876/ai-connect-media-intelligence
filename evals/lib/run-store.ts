import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { caseOf, setOf } from "./dataset";
import { resultSchema, runId, runSchema, type CaseResult, type Run } from "./schema";

export type Header = Omit<Run, "version" | "results" | "note">;

const pathOf = (dir: string, id: string) => join(/*turbopackIgnore: true*/ dir, runId.parse(id) + ".json");

export async function loadRun(dir: string, id: string): Promise<Run | null> {
  let text: string;
  try {
    text = await readFile(pathOf(dir, id), "utf8");
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw cause;
  }
  // A damaged file throws here, so nothing is ever written over it.
  return runSchema.parse(JSON.parse(text));
}

// A run holds one model, one version of the code and one version of the cases, or its numbers would mean nothing.
// The page asks this before it sends the first question, so no credit is spent on answers that cannot be saved.
export function mismatch(run: Run, now: Pick<Header, "kind" | "dataset" | "code"> & { provider?: Run["provider"] }) {
  return run.kind !== now.kind ? "kind" : run.dataset !== now.dataset ? "version of the cases"
    : run.code !== now.code ? "version of the application"
      : now.provider && (run.provider.name !== now.provider.name || run.provider.model !== now.provider.model) ? "AI model" : null;
}

// One case at a time, so a run can stop anywhere and go on later.
export async function saveResult(dir: string, header: Header, value: CaseResult): Promise<Run> {
  const result = resultSchema.parse(value);
  if (!caseOf(result.case)) throw new Error("There is no case " + result.case);
  const found = await loadRun(dir, header.id);
  const run = found ?? runSchema.parse({ version: 1, ...header, results: [] });
  const differs = mismatch(run, header) ?? (run.results.some(row => setOf(row.case) !== setOf(result.case)) ? "version of the cases" : null);
  if (differs) throw new Error(`This run was made with another ${differs}. Give the new run its own name.`);
  const before = run.results.find(row => row.case === result.case);
  // Two open tabs could ask the same case. The first answer stays.
  if (before?.turns.at(-1)!.status === "done") throw new Error(`${result.case} already has an answer in this run.`);
  const next = before ? { ...result, attempts: (before.attempts ?? 1) + 1 } : result;
  const saved = runSchema.parse({ ...run, results: before ? run.results.map(row => row === before ? next : row) : [...run.results, next] });
  await mkdir(dir, { recursive: true });
  const path = pathOf(dir, header.id);
  await writeFile(path + ".tmp", JSON.stringify(saved, null, 1) + "\n");
  await rename(path + ".tmp", path);
  return saved;
}
