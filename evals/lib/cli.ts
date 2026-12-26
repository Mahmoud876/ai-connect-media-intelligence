import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readRuns, renderChecks, renderRun } from "./results";
import { reviewForm } from "./review";
import { runId, runSchema } from "./schema";

const help = `npm run eval                     Compute every result page again. Needs no AI.
npm run eval -- review <run>     Write an empty review form for a run.
npm run eval:site                Open the page that asks a real AI, at http://127.0.0.1:3214`;

export function main(root: string, [command = "results", name]: string[]) {
  if (command === "results") {
    const runs = readRuns(root);
    mkdirSync(join(root, "results"), { recursive: true });
    const pages = [["without-ai", renderChecks(runs)], ...runs.map(({ run, reviews }) => [run.id, renderRun(run, reviews)])];
    for (const [id, text] of pages) writeFileSync(join(root, "results", id + ".md"), text);
    return pages.map(([id]) => `evals/results/${id}.md`).join("\n");
  }
  if (command === "review" && name) {
    const run = runSchema.parse(JSON.parse(readFileSync(join(root, "runs", runId.parse(name) + ".json"), "utf8")));
    const path = join(root, "reviews", run.id + ".human.json");
    // A review takes hours. Never write over one.
    if (existsSync(path)) throw new Error("There is already a review of this run: " + path);
    writeFileSync(path, JSON.stringify(reviewForm(run, "human"), null, 1) + "\n");
    return path;
  }
  return help;
}
