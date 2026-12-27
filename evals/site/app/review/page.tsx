import { readdirSync } from "node:fs";
import { loadReview, reviewData, sets, type Choice } from "../../../lib/review";
import { loadRun } from "../../../lib/run-store";
import { languages } from "../../../../src/lib/source";
import { reviewSchema, runId } from "../../../lib/schema";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { version } from "../../version";
import { Reviewer } from "./reviewer";

export const dynamic = "force-dynamic";
const names: Record<Choice["set"], string> = {
  short: "Short list: doubtful statements and a random sample", answers: "Whole answers", all: "Every statement",
};
const list = (folder: string) => {
  try {
    return readdirSync(/*turbopackIgnore: true*/ folder).filter(file => file.endsWith(".json")).map(file => file.slice(0, -5)).sort();
  } catch {
    return [];
  }
};

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const { kind, runs, reviews } = version();
  const reviewer = kind === "scripted" ? "scripted" as const : "human" as const;
  const id = runId.safeParse(query.run);
  const set = sets.find(item => item === query.set) ?? "short";
  const read = languages.filter(item => [query.read].flat().includes(item));
  const run = id.success ? await loadRun(runs, id.data) : null;
  // The draft only chooses which statements are on the short list. The page never receives its labels.
  const drafted = run && list(reviews).includes(run.id + ".ai-draft");
  const draft = drafted ? reviewSchema.parse(JSON.parse(await readFile(join(/*turbopackIgnore: true*/ reviews, run.id + ".ai-draft.json"), "utf8"))) : undefined;
  const data = run && read.length ? reviewData(run, draft, loadReview(reviews, run.id, reviewer), { set, read }) : null;
  return <main>
    <h1>Review answers</h1>
    <p>For a person only. Compare each statement with the passage it cites. Every decision is saved at once in <code>evals/reviews</code>, without your name.
      Labels that an AI suggested earlier are not shown here, so they cannot influence you.</p>
    {kind === "scripted" && <p className="note"><strong>Scripted answers.</strong> This tests the page. Nothing here counts as a review.</p>}
    <form>
      <label>Run<select name="run" defaultValue={run?.id}>{list(runs).map(name => <option key={name}>{name}</option>)}</select></label>
      <label>What to review<select name="set" defaultValue={set}>{sets.map(item => <option key={item} value={item}>{names[item]}</option>)}</select></label>
      <fieldset><legend>Languages you read well</legend>
        <label><input type="checkbox" name="read" value="en" defaultChecked={!run || read.includes("en")} />English</label>
        <label lang="ar"><input type="checkbox" name="read" value="ar" defaultChecked={!run || read.includes("ar")} />العربية</label>
      </fieldset>
      <button>Open</button>
    </form>
    {run && !read.length && <p role="status">Choose at least one language.</p>}
    {data && <Reviewer key={[data.run, set, ...read].join()} data={data} />}
  </main>;
}
