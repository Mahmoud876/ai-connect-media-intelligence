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
import { requestOf } from "../request";

// The application has no time limit of its own, so a silent provider would hold up the whole run.
const limitMs = 300_000;
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const hostileFetch: typeof fetch = (url, init) => fetch(String(url).replace("/api/mcp", "/api/hostile"), init);
type Ending = { result: CaseResult } | { problem: string };

function CaseRun({ task, sources, finish }: { task: Task; sources: Source[]; finish: (ending: Ending) => void }) {
  const [tools] = useState(() => scopedTools(task.scope, task.library === "hostile" ? hostileFetch : undefined));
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
        if (accountProblem(refusal)) return { problem: error ?? "The AI account needs attention." };
        const last = seen[index];
        if (!last) return { problem: error ?? "The question was not sent." };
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

type Active = { id: string; startedAt: string; provider: Run["provider"]; queue: Task[] };
type Done = { case: string; status: string };

async function send<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "The page could not save the result");
  return body;
}

function Console({ tasks, sources }: { tasks: Task[]; sources: Source[] }) {
  const { client, state, openPicker } = useAiConnect();
  const [name, setName] = useState("");
  const [group, setGroup] = useState("all");
  const [active, setActive] = useState<Active | null>(null);
  const [done, setDone] = useState<Done[]>([]);
  const [message, setMessage] = useState("");
  const connection = state.status === "connected" ? answeringState(state) : null;
  const suggested = connection ? "baseline-" + `${connection.model ?? connection.providerName}`.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(0, 60) : "";
  const chosen = tasks.filter(task => group === "all" || task.category === group);
  const questions = chosen.reduce((sum, task) => sum + task.questions.length, 0);
  const current = active?.queue[0];

  async function start(again: boolean) {
    const now = answeringState(client.state);
    if (!now) return openPicker();
    const id = name || suggested;
    try {
      const saved = await send<{ done: Done[] }>("/api/runs?id=" + encodeURIComponent(id));
      const skip = new Set(saved.done.filter(row => !again || row.status === "done").map(row => row.case));
      const queue = chosen.filter(task => !skip.has(task.id));
      setDone(saved.done);
      setMessage(queue.length ? "" : "Every chosen case already has an answer in this run.");
      setActive(queue.length ? { id, queue, startedAt: new Date().toISOString(), provider: { name: now.providerName, model: now.model ?? null } } : null);
    } catch (cause) {
      setMessage((cause as Error).message);
    }
  }

  async function finish(ending: Ending) {
    if (!active) return;
    const now = answeringState(client.state);
    const { queue, ...run } = active;
    try {
      if ("problem" in ending) throw new Error(ending.problem);
      if (now?.providerName !== run.provider.name || (now.model ?? null) !== run.provider.model) throw new Error("The AI account or model changed.");
      const { result } = ending;
      await send("/api/runs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...run, result }) });
      setDone(rows => [...rows.filter(row => row.case !== result.case), { case: result.case, status: result.turns.at(-1)!.status }]);
      const rest = queue.slice(1);
      setActive(rest.length ? { ...active, queue: rest } : null);
      if (!rest.length) setMessage("Finished. Every chosen case has a result.");
    } catch (cause) {
      setActive(null);
      setMessage(`Paused at ${queue[0].id}. ${(cause as Error).message} Start again to continue from this case.`);
    }
  }

  const failed = done.filter(row => row.status !== "done").length;
  return <>
    <p><button onClick={openPicker}>{connection ? `${connection.providerName}${connection.model ? " · " + connection.model : ""}` : "Connect AI"}</button></p>
    <form onSubmit={event => { event.preventDefault(); void start(false); }}>
      <label>Run name<input value={name} placeholder={suggested} onChange={event => setName(event.target.value)} disabled={!!active} /></label>
      <label>Cases<select value={group} onChange={event => setGroup(event.target.value)} disabled={!!active}>
        <option value="all">All categories</option>
        {[...new Set(tasks.map(task => task.category))].map(item => <option key={item}>{item}</option>)}
      </select></label>
      {active ? <button type="button" onClick={() => { setActive(null); setMessage(`Stopped at ${current!.id}. Start again to continue from this case.`); }}>Stop</button>
        : <button disabled={!connection}>Start or continue</button>}
      {!active && failed > 0 && <button type="button" onClick={() => start(true)}>Ask failed cases again</button>}
    </form>
    <p>{chosen.length} cases, {questions} questions. They run one after another. Keep this tab open.</p>
    <p role="status">{active ? `${active.queue.length} cases left` : message}</p>
    {current && <CaseRun key={active.id + current.id} task={current} sources={sources} finish={finish} />}
    {done.length > 0 && <><h2>{done.length} answered{failed ? `, ${failed} failed` : ""}</h2>
      <table><thead><tr><th>Case</th><th>Status</th></tr></thead>
        <tbody>{done.toReversed().map(row => <tr key={row.case}><td>{row.case}</td><td>{row.status}</td></tr>)}</tbody></table></>}
  </>;
}

export function Runner(props: { tasks: Task[]; sources: Source[] }) {
  const [client] = useState(() => new AiConnect({ siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY || undefined }));
  return <AiConnectProvider client={client} locale="en"><Console {...props} /></AiConnectProvider>;
}
