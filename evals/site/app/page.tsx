import { allSources, cases, questionSets, unseenCases } from "../../lib/dataset";
import { taskOf } from "../../lib/tasks";
import { version } from "../version";
import { Runner } from "./runner";

export const dynamic = "force-dynamic";

export default function Page() {
  const { commit, code, kind } = version();
  return <main>
    <h1>SignalLens evaluation</h1>
    <p>This page sends the evaluation questions to the AI account you connect, with the application&apos;s own instructions and tools.
      It uses your plan or credit. Answers are saved on this computer in <code>evals/runs</code>, with the name of the provider and model
      and nothing else about your account. To label answers that are already stored, open <a href="/review">the review page</a>.</p>
    {kind === "scripted" && <p className="note"><strong>Scripted answers.</strong> This run tests the page itself. Its results never count as AI accuracy.</p>}
    <Runner tasks={[...cases, ...unseenCases].map(taskOf)} sources={allSources} code={code} gapMs={kind === "scripted" ? 0 : 5000} />
    <p>Original cases {questionSets.original.hash} · unseen cases {questionSets.unseen.hash} · application code {code} · commit {commit}</p>
  </main>;
}
