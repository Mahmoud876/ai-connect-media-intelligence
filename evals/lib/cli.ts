import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { preserve } from "./preserve";
import { readRuns, renderChecks, renderRun } from "./results";

const help = `npm run eval        Compute every result page again. Needs no AI.
npm run eval:site   Open the local pages at http://127.0.0.1:3214
                      /        asks a real AI, after you confirm
                      /review  lets a person label the answers. Needs no AI.`;

export function main(root: string, [command = "results"]: string[]) {
  if (command === "results") {
    const runs = readRuns(root);
    // Stops here if a stored answer or draft label is no longer what it was. New ones are added to the list.
    const list = join(root, "preserved.json");
    const kept = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : { answers: {}, drafts: {} };
    writeFileSync(list, JSON.stringify(preserve(kept, runs), null, 1) + "\n");
    mkdirSync(join(root, "results"), { recursive: true });
    const pages = [["without-ai", renderChecks(runs)], ...runs.map(({ run, reviews }) => [run.id, renderRun(run, reviews)])];
    for (const [id, text] of pages) writeFileSync(join(root, "results", id + ".md"), text);
    return pages.map(([id]) => `evals/results/${id}.md`).join("\n");
  }
  return help;
}
