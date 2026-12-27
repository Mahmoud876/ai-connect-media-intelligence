"use client";

import { useEffect, useRef, useState } from "react";
import { AiConnect, answeringState } from "@tensorpass/aiconnect";
import { AiConnectProvider, useAiChat, useAiConnect } from "@tensorpass/aiconnect-react";
import { guards } from "../../../src/lib/policy";
import { scopedTools } from "../../../src/lib/scoped-tools";
import type { Source } from "../../../src/lib/source";
import type { CaseResult, Run, TurnResult } from "../../lib/schema";
import type { Task } from "../../lib/tasks";
import { accountProblem, readTurn } from "../measure";
import { queueOf, waitBefore } from "../pace";
import { requestOf } from "../request";

// The same limit as a comparison in the application. Ask AI has none, so a silent provider would hold up the whole run.
const limitMs = 300_000;
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const fetchFrom = (library: string): typeof fetch => (url, init) => fetch(String(url).replace("/api/mcp", "/api/" + library), init);
type Ending = { result: CaseResult } | { problem: string; refusal?: ReturnType<typeof useAiChat>["refusal"] };

function CaseRun({ task, sources, finish }: { task: Task; sources: Source[]; finish: (ending: Ending) => void }) {
  const [tools] = useState(() => scopedTools(task.scope, task.library === "base" ? undefined : fetchFrom(task.library)));
  const [session] = useState(() => crypto.getRandomValues(new Uint32Array(4)).join("-"));
  const chat = useAiChat({ system: requestOf(task, session), tools, guards, toolImages: false });
  const latest = useRef({ chat, finish });
  const started = useRef(false);
  const first = useRef<number | null>(null);
  const turn = chat.turns.at(-1);
  const text = turn?.answer;
  useEffect(() => { latest.current = { chat, finish }; });
  useEffect(() => { if (text) first.current ??= performance.now(); }, [text]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    async function ask(): Promise<Ending> {
      const startedAt = new Date().toISOString();
      const turns: TurnResult[] = [];
      for (const [index, question] of task.questions.entries()) {
        const start = performance.now();
        let late = false;
        first.current = null;
        const timer = setTimeout(() => { late = true; latest.current.chat.stop(); }, limitMs);
        await latest.current.chat.send(question);
        const ms = performance.now() - start;
        clearTimeout(timer);
        // The hook settles its state shortly after the promise.
        for (let wait = 0; wait < 100 && (latest.current.chat.busy || latest.current.chat.turns.length <= index); wait++) await pause(20);
        const { chat: { turns: seen, error, refusal } } = latest.current;
        if (accountProblem(refusal)) return { problem: error ?? "The AI account needs attention.", refusal };
        const last = seen[index];
        if (!last) return { problem: error ?? "There is no answer. Check that the AI account is still connected." };
        turns.push(readTurn(last, {
          error: late ? `No complete answer within ${limitMs / 60_000} minutes` : error, ms, sources,
          firstTextMs: first.current === null ? null : first.current - start,
        }));
        if (turns.at(-1)!.status !== "done") break;
      }
      return { result: { case: task.id, startedAt, turns } };
    }
    ask().catch((): Ending => ({ problem: "The page could not ask this question." })).then(ending => latest.current.finish(ending));
  }, [task, sources]);

  return <section aria-label="Current case">
    <h2>{task.id}</h2>
    <p dir="auto" lang={task.language}>{turn?.question ?? task.questions[0]}</p>
    <p>{turn?.tools.map(row => row.call.name).join(", ") || "No tool used yet"}</p>
    {text && <div className="answer" dir="auto">{text}</div>}
  </section>;
}

// Until is the time of the next question while the page waits. Tries counts the waits for the current case.
type Active = { id: string; startedAt: string; provider: Run["provider"]; queue: Task[]; until: number | null; tries: number };
type Done = { case: string; status: string };
type Saved = { done: Done[]; provider: Run["provider"] | null; mismatch: string | null };

// A short gap between cases keeps the run below the limits that providers set on requests per minute.
type Props = { tasks: Task[]; sources: Source[]; code: string; gapMs: number };

async function send<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "The page could not save the result");
  return body;
}

function Console({ tasks: all, sources, code, gapMs }: Props) {
  const { client, state, openPicker } = useAiConnect();
  const [name, setName] = useState("");
  // A run holds one set of questions. The server refuses to mix them.
  const [set, setSet] = useState("original");
  const tasks = all.filter(task => (task.library === "unseen") === (set === "unseen"));
  const [group, setGroup] = useState("all");
  // What the next run would ask. Nothing goes to the provider until a person confirms it.
  const [plan, setPlan] = useState<Active | null>(null);
  const [active, setActive] = useState<Active | null>(null);
  const [done, setDone] = useState<Done[]>([]);
  const [message, setMessage] = useState("");
  const connection = state.status === "connected" ? answeringState(state) : null;
  // The set and the code are in the name, so a changed application starts a run of its own.
  const suggested = connection ? `${set}-${code}-${connection.model ?? connection.providerName}`.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(0, 80) : "";
  const chosen = tasks.filter(task => group === "all" || task.category === group);
  const count = (list: Task[]) => list.reduce((sum, task) => sum + task.questions.length, 0);
  const current = active?.queue[0];
  const until = active?.until ?? null;
  useEffect(() => {
    if (until === null) return;
    const timer = setTimeout(() => setActive(run => run && { ...run, until: null }), until - Date.now());
    return () => clearTimeout(timer);
  }, [until]);

  async function prepare(again: boolean) {
    const now = answeringState(client.state);
    if (!now) return openPicker();
    const id = name || suggested;
    setPlan(null);
    try {
      const saved = await send<Saved>(`/api/runs?set=${set}&id=${encodeURIComponent(id)}`);
      const provider = { name: now.providerName, model: now.model ?? null };
      setDone(saved.done);
      const differs = saved.mismatch ?? (saved.provider && (saved.provider.name !== provider.name || saved.provider.model !== provider.model) ? "AI model" : null);
      if (differs) return setMessage(`Nothing was asked. This run was made with another ${differs}. Give the new run its own name.`);
      const skip = new Set(saved.done.filter(row => !again || row.status === "done").map(row => row.case));
      const queue = queueOf(chosen, skip);
      setMessage(queue.length ? "" : "Every chosen case already has an answer in this run.");
      setPlan(queue.length ? { id, queue, until: null, tries: 0, startedAt: new Date().toISOString(), provider } : null);
    } catch (cause) {
      setMessage((cause as Error).message);
    }
  }

  async function finish(ending: Ending) {
    if (!active) return;
    const now = answeringState(client.state);
    const { queue, id, startedAt, provider } = active;
    const run = { id, startedAt, provider };
    const wait = "problem" in ending ? waitBefore(ending.refusal ?? null, active.tries) : null;
    if (wait !== null) {
      setMessage((ending as { problem: string }).problem);
      return setActive({ ...active, until: Date.now() + wait, tries: active.tries + 1 });
    }
    try {
      if ("problem" in ending) throw new Error(ending.problem);
      if (now?.providerName !== run.provider.name || (now.model ?? null) !== run.provider.model) throw new Error("The AI account or model changed.");
      const { result } = ending;
      await send("/api/runs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...run, result }) });
      setDone(rows => [...rows.filter(row => row.case !== result.case), { case: result.case, status: result.turns.at(-1)!.status }]);
      const rest = queue.slice(1);
      setActive(rest.length ? { ...active, queue: rest, until: Date.now() + gapMs, tries: 0 } : null);
      setMessage(rest.length ? "" : "Finished. Every chosen case has a result.");
    } catch (cause) {
      setActive(null);
      setMessage(`Paused at ${queue[0].id}. ${(cause as Error).message} Start again to continue from this case.`);
    }
  }

  const failed = done.filter(row => row.status !== "done").length;
  return <>
    <p><button onClick={openPicker}>{connection ? `${connection.providerName}${connection.model ? " · " + connection.model : ""}` : "Connect AI"}</button></p>
    <form onSubmit={event => { event.preventDefault(); void prepare(false); }}>
      <label>Run name<input value={name} placeholder={suggested} onChange={event => { setName(event.target.value); setPlan(null); }} disabled={!!active} /></label>
      <label>Questions<select value={set} onChange={event => { setSet(event.target.value); setGroup("all"); setDone([]); setPlan(null); setMessage(""); }} disabled={!!active}>
        <option value="original">Original</option>
        <option value="unseen">Unseen</option>
      </select></label>
      <label>Cases<select value={group} onChange={event => { setGroup(event.target.value); setPlan(null); }} disabled={!!active}>
        <option value="all">All categories</option>
        {[...new Set(tasks.map(task => task.category))].map(item => <option key={item}>{item}</option>)}
      </select></label>
      {active ? <button type="button" onClick={() => { setActive(null); setMessage(`Stopped at ${current!.id}. Start again to continue from this case.`); }}>Stop</button>
        : <button disabled={!connection}>Show what is left</button>}
      {!active && failed > 0 && <button type="button" onClick={() => prepare(true)}>Show failed cases again</button>}
    </form>
    <p>{chosen.length} cases, {count(chosen)} questions in total. They run one after another.</p>
    {plan && !active && <section aria-label="Ready to ask" className="note">
      <p><strong>Nothing has been sent yet.</strong> {plan.queue.length} {plan.queue.length === 1 ? "case is" : "cases are"} left in {plan.id}, in this order: {plan.queue.map(task => task.id).join(", ")}.</p>
      <p>The answers use the plan or credit of {plan.provider.name}{plan.provider.model ? " · " + plan.provider.model : ""}. Keep this tab open until the end.</p>
      <button onClick={() => { setActive({ ...plan, startedAt: new Date().toISOString() }); setPlan(null); }}>Ask {count(plan.queue)} {count(plan.queue) === 1 ? "question" : "questions"} now</button>
    </section>}
    <p role="status">{!active ? message : `${active.queue.length} cases left.` + (until !== null && message
      ? ` ${message} Trying ${current!.id} again at ${new Date(until).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })}. Nothing to do, keep this tab open.` : "")}</p>
    {current && until === null && <CaseRun key={active.id + current.id + active.tries} task={current} sources={sources} finish={finish} />}
    {done.length > 0 && <><h2>{done.length} answered{failed ? `, ${failed} failed` : ""}</h2>
      <table><thead><tr><th>Case</th><th>Status</th></tr></thead>
        <tbody>{done.toReversed().map(row => <tr key={row.case}><td>{row.case}</td><td>{row.status}</td></tr>)}</tbody></table></>}
  </>;
}

export function Runner(props: Props) {
  const [client] = useState(() => new AiConnect({ siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY || undefined }));
  return <AiConnectProvider client={client} locale="en"><Console {...props} /></AiConnectProvider>;
}
