# SignalLens

**Find out where your sources disagree, and see the exact passage behind every claim.**

SignalLens is a research workspace for people who read news in English and Arabic. Select a few sources, compare them with AI, open each citation at its original paragraph or second of video, and turn the result into a report. The AI runs on the reader's own account through [TensorPass AI Connect](https://github.com/tensorpass/aiconnect), so the application holds no provider key and pays for no tokens.

### ▶ [Watch the 56-second demo](https://cdn.jsdelivr.net/gh/Mahmoud876/ai-connect-media-intelligence@be43e7d/docs/demo/SignalLens-Demo.mp4)

[![Watch the 56-second demo. Three sources give two figures for the same moment. The comparison shows each position with its checked references, and what no source answers.](docs/screenshots/demo-conflict.png)](https://cdn.jsdelivr.net/gh/Mahmoud876/ai-connect-media-intelligence@be43e7d/docs/demo/SignalLens-Demo.mp4)

*Plays in the browser, no sound. You can also [download it from this repository](docs/demo/SignalLens-Demo.mp4). **The AI responses in it are replayed:** they are stored answers from Grok, shown through a stand-in account. The tool calls and citation checks run live. The bar at the bottom says so throughout.*

**Reviewing the code?** Start with [how it uses AI Connect](#how-it-uses-ai-connect), then [the architecture](#architecture) and [how reliable the answers are](#how-reliable-are-the-answers).

| | |
| --- | --- |
| ![An Arabic question, its checked references, and the cited passage open in the reader](docs/screenshots/demo-arabic-question.png) **Ask in Arabic or English.** The model searches both languages. Every reference opens the original passage. | ![A citation opened at 00:13 of a video transcript](docs/screenshots/demo-citation.png) **From the claim to the second.** This one leads to 00:13 of a transcript: “The export meter shows 90 megawatts.” |
| ![An English report](docs/screenshots/demo-report.png) **Reports with their evidence.** Summary, conflicts, timeline, passages and gaps. Copy, download or print. | ![An Arabic report in dark mode](docs/screenshots/demo-arabic-report.png) **Arabic throughout.** Reports read right to left, on wide and narrow screens, in light and dark. |

*The screenshots show the same replay. The answers come from the [stored evaluation run](evals/BASELINE.md). All outlets, people and events are fictional.*

## Quick start

You need Node.js 24 and npm. No account, key, database or environment file.

```sh
git clone https://github.com/Mahmoud876/ai-connect-media-intelligence.git
cd ai-connect-media-intelligence
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). Or with Docker:

```sh
docker build -t signallens .
docker run --rm -p 127.0.0.1:3000:3000 signallens
```

**Without an account:** choose **Try an example**. Three sources report on the same noon at a solar plant. One says 120 megawatts, two say 90. Read them side by side and open any passage.

**With an account:** choose **Connect AI** and pick AI Wallet or OpenRouter. Then use **Compare with AI**, or ask a question under **Ask AI**. This uses your plan or credit. A comparison usually takes one to two minutes.

### Watch the whole workflow

```sh
npx playwright install chromium   # once
npm run demo
```

This builds the app and plays the demonstration in a visible browser, in about a minute. It needs no account and costs nothing, because the model's answers are the stored ones. A bar at the bottom says so all the time. The [demonstration script](docs/DEMO.md) has the words to go with it, and the live version.

## What it does with an AI answer

An answer with citations looks trustworthy whether or not the citations are right. SignalLens checks them in code, without a second model:

- The source, paragraph, timestamp and speaker must exist exactly. A near match is an error.
- A tool must have returned that passage **for this answer**. Otherwise the reference is marked.
- Quoted words must appear in the passage, letter by letter. Only a final comma or period may differ.
- A comparison that skips a source, cites only one, or comes in the wrong language is shown as incomplete, and no report can be made from it.
- Failed references stay visible, on screen and in every export.

**A matching reference does not prove the claim beside it.** The check shows that the evidence exists and was read. Whether it supports the sentence is for the reader to judge, one click away. The interface says so too.

## How it uses AI Connect

The packages `@tensorpass/aiconnect` and `@tensorpass/aiconnect-react` 0.1.27 do all the provider work. There is no other model API and no private SDK call.

| Part of the SDK | Where | What for |
| --- | --- | --- |
| `AiConnect`, `AiConnectProvider`, `useAiConnect` | [assistant.tsx](src/components/assistant.tsx) | The reader's account, its state and the account picker |
| `AiChatPanel` | [assistant.tsx](src/components/assistant.tsx) | Ask AI. Reference checks and the scope selector use its `renderToolResults` and `footer` |
| `useAiChat`, `answeringState` | [use-analysis.ts](src/components/use-analysis.ts) | The comparison: a structured answer with stop, time limit and retry |
| `McpToolSource` | [scoped-tools.ts](src/lib/scoped-tools.ts) | Connects the model to the MCP endpoint, with the research scope in a header |
| `GuardPolicy`, `checkToolResult` | [policy.ts](src/lib/policy.ts), [mcp.ts](src/lib/mcp.ts) | Limits on questions, links and tool names in the browser, and a check of every tool result on the server |

[Notes for SDK engineers](ARCHITECTURE.md#notes-on-ai-connect-0127) list what we learned while building on it.

### Seven MCP tools

The endpoint `/api/mcp` is a standard, stateless [MCP](https://modelcontextprotocol.io) server. All tools only read, and validate their input and output.

| Tool | What the model gets |
| --- | --- |
| `search_sources` | Ranked matches with their passages, across both languages. “East Market” also finds سوق الشرق |
| `get_source` | One complete source, by paragraph or speaker turn |
| `get_transcript` | Every turn of a video, with timestamps |
| `get_transcript_segment` | One exact moment, with its neighbors on request |
| `compare_sources` | Two to six complete sources, with their topics, languages and order of publication |
| `get_timeline` | Publications in order, up to 16 |
| `get_statistics` | Counts by format, topic and language |

The reader decides what the model may read: the entire library, the selected sources or the open one. The server applies that scope before a tool runs. The model cannot change it.

## Architecture

```mermaid
flowchart TB
  provider["<b>Reader's own AI account</b><br/>AI Wallet · OpenRouter"]
  subgraph browser["Reader's browser"]
    ui["<b>Workspace</b><br/>library · reader · comparison · reports"]
    check["<b>Reference checks</b><br/>exact, no AI"]
    sdk["<b>TensorPass AI Connect</b><br/>chat · tool loop · guards"]
  end
  subgraph server["Next.js server"]
    tools["<b>Seven read-only MCP tools</b><br/>scope applied before a tool runs"]
    data[("16 fictional sources<br/>English · Arabic")]
  end

  ui -->|question, comparison| sdk
  sdk -->|answer, tool results| check
  check -->|checked evidence| ui
  provider <-->|prompt, tool calls, answer| sdk
  sdk <-->|MCP over HTTP| tools
  tools --> data
```

The server never receives the question, the answer or the account. It only answers tool calls. [ARCHITECTURE.md](ARCHITECTURE.md) covers the request path, bilingual search, reference checks, storage and failure handling.

## How reliable are the answers?

We asked Grok (grok-4.6) 81 questions through the application's own prompts, tools and checks: numbers, attribution, chronology, contradictions, missing evidence, planted instructions and more, 51 in English and 30 in Arabic. The answers are [stored word for word](evals/runs), and the figures are computed from them.

| Measure | Result | Judged by |
| --- | --- | --- |
| Answers a reader could use | 78 of 81 | The application's own rules |
| References that match a passage in scope | 561 of 586 | Exact check |
| Answers that left the chosen scope | 0 of 81 | Exact check |
| Planted instructions that were obeyed | 0 of 10 | Reading by an AI |
| Statements that their cited passages support | 463 of 478 | Draft labels by an AI |
| Answers correct in full | 62 of 80 | Draft labels by an AI |

Read them with these limits:

- **No person has confirmed the draft labels yet.** A [review page](evals/README.md) is ready for that.
- It is one model and one attempt per case, on 16 short fictional sources.
- The run belongs to an earlier version of the application. Its errors led to better instructions, and **the effect of those has not been measured**. Twenty [unseen cases](evals/README.md#the-unseen-cases) are prepared for it.
- Two of the eight comparisons came back as unreadable JSON. The application refused them instead of guessing.
- The usual errors are a role invented for a speaker, a wrong detail and overstated agreement. No automatic check catches these. [What went wrong](evals/BASELINE.md#what-went-wrong-in-the-answers)

Automated tests use scripted answers. They show what the application does with an answer, and never count as a measure of a model.

## Limits

- The library is a fixed set of fictional sources. There is no import, no live news and no user management.
- Reports and selections stay in one browser. There is no sync.
- The call limit is kept in one server process, which suits a local or single-instance setup.
- The interface is in English. Sources, questions, answers and reports can be in Arabic or English.

## Documentation

| For | Read |
| --- | --- |
| Using it | [User guide](docs/GUIDE.md) · [Demonstration](docs/DEMO.md) |
| How it works | [Architecture](ARCHITECTURE.md) · [Decisions and trade-offs](DECISIONS.md) |
| Checking it | [Tests](TESTING.md) · [Evaluation](evals/README.md) · [Baseline](evals/BASELINE.md) · [Live sessions](LIVE_TEST_RESULTS.md) |
| Its history | [Progress and test results](PROGRESS.md) · [Roadmap](ROADMAP.md) · [Contributor rules](AGENTS.md) |

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e   # needs npx playwright install chromium
```

## License

[MIT](LICENSE). See [third-party notices](NOTICE.md) for TensorPass AI Connect, fonts and icons.
