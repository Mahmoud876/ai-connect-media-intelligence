# Verification guide

Use Node.js 24 LTS and npm. Install the locked dependencies and browser once, then run the checks from the repository root.

```sh
npm ci
npx playwright install chromium
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Playwright starts the production build on 127.0.0.1 ports 3204, 3205, 3206, 3208, 3209 and 3210, one per test file, because each server allows 90 tool calls a minute. It also builds the separate [evaluation page](evals/README.md) and starts it on port 3207, always with a fresh server. Outside CI it reuses servers already running there. Leave the ports free to ensure the fresh build is tested. Set the environment variable `CAPTURE=1` to refresh the screenshots in docs/screenshots. Use a clean browser profile and the default keyless environment for these checks.

## What the tests prove

- **Vitest** checks corpus counts, unique IDs, date ordering, strictly increasing timestamps, bilingual search, conflicting passages, empty results, limits and malformed output. It exercises the HTTP route, strict input rejection, output parity, body and origin checks, quota recovery, the official MCP in-memory client and server-side withholding.
- **AI Connect contracts** run the installed runConversation implementation with a scripted ProviderSession confined to tests. The actual McpToolSource discovers and calls the actual handler. The test checks the passage delivered to the session and streamed text callbacks. Cancellation is tested before execution. Guard tests cover an injection question and an external link.
- **Playwright** exercises desktop selection, search, theme, focus, tablet navigation, mobile transcript reading, the SDK panel and account picker. A separate network test in the same suite runs McpToolSource against the production HTTP server.
- **Docker** uses npm ci and a standalone production build. Start the image with the README instructions and use the HTTP check below. Run it with the same port as your container mapping.

## Kinds of evidence

Never mix them, and never report the first three as AI accuracy.

| Kind | Where | Shows |
| --- | --- | --- |
| Without AI | `npm test`, `npm run eval` | Tools, scope, reference checks and scoring work as designed |
| Scripted answers | `e2e/*.spec.ts` | The application and the evaluation page handle a given answer correctly |
| Replayed answers | `npm run demo`, `demo/demo.spec.ts` | The application handles three stored answers of a real model. The tool calls run again, the model does not |
| Real provider | `npm run eval:site` and the live checks below | How one model answered on one day |

## Evaluation checks

| Automated layer | Verified behavior |
| --- | --- |
| evaluation-dataset.test.ts | Size and balance of the 81 cases, passages that exist and lie inside the scope of the case, a case for each kind of documented live failure |
| evaluation-unseen.test.ts | The 20 unseen cases are balanced, unchanged since they were written and free of names from the library and the instructions. Each can be passed by an answer made of its own expected facts. They run through the application's own tools and never mix with the original cases, whose version is unchanged |
| evaluation-scoring.test.ts | Every measure with a right and a wrong answer. Scripted runs are refused |
| evaluation-integrity.test.ts | Empty, blank and punctuation-only answers and unreadable comparisons get no credit, in either language. Obeying a planted instruction and finishing the task are separate. Labels cannot credit an unusable answer |
| evaluation-review.test.ts | The short list and its weighting, what the reviewer sees and never sees, saving and continuing, and the comparison with the AI draft. The decisions in it are made up |
| evaluation-recorded.test.ts | The three stored reports are read back word for word |
| evaluation-page.test.ts | The page sends the application's own wording and scope and never the expected answer. Saving, repeating, refusing to mix models, versions or damaged files or to replace an answer. The open injection cases come first |
| evaluation-results.test.ts | Committed result pages match the stored answers. AI drafts and reviews by a person stay apart. A changed answer or draft label is named |
| claim-checks.test.ts | The experimental checks for numbers, names, times, passages, causes and questions |
| hostile-sources.test.ts | Sources with planted instructions cannot widen the scope through any tool, and reach a model only inside the SDK's envelope |
| evaluation.spec.ts | Nothing is sent before a person confirms. A person can label English and Arabic answers with the keyboard. The page asks, saves, waits and tries again after a limit, pauses on an account problem, continues and stops, with scripted answers. The unseen cases are a run of their own |

How to run the real evaluation and review its answers is in [evals/README.md](evals/README.md).

## Phase 6B.1 reliability checks

| Automated layer | Verified behavior |
| --- | --- |
| tool-reliability.test.ts, timeline | All 16 publications in order, the limit of 16, and `truncated` with a 17th |
| tool-reliability.test.ts, withheld sources | A source with a tool name or a secret is left out alone and named. Its text appears in no result of any tool. Scope still comes first. Neither a source nor its text can fake the notice |
| tool-reliability.test.ts, answers that stall (6B.2) | The headers arrive and the body does not. Stopping through the SDK ends the request at once, also over a real connection to a local server, and nothing is repeated. Without a stop there is one repeat. No timer, listener or tracked request is left after success, refusal, failure, timeout or cancellation |
| tool-reliability.test.ts, lost requests | One repeat after silence or a dropped connection, none after a refusal or the reader's stop, a clear reason after the second failure, and a working next call |
| instructions.test.ts | Chat and comparison get the same rules of evidence. The instructions hold no source ID, title, publisher or speaker. It cannot show that a model follows them |
| evidence.test.tsx | Final punctuation inside a reference, the exact title or publisher of the cited source, a difference in capital letters only, and one notice for sources named without a passage |
| recovery.spec.ts | A silent provider is stopped after five minutes and nothing is sent afterwards. Stop works even if the connection ignores it, and ends a library request whose answer has started to arrive. An unreadable answer is asked again only on request, in its own language |
| answers.spec.ts | The whole timeline reaches the model after its first request was lost |

To check the time limit by hand you need a provider that hangs, so the browser test moves the clock instead. All provider answers in these tests are scripted.

## First use, recovery and accessibility checks

| Automated layer | Verified behavior |
| --- | --- |
| examples.test.ts | The examples exist, cover one topic in both languages and state only figures that their sources contain. The introduction stays closed, and an older stored workspace keeps its data |
| firstuse.spec.ts, workflow | From the first page to a comparison in one step, without an account or any request outside this computer. An example never replaces a selection. A running comparison stays visible from the library, and the browser asks before an unsaved analysis is lost |
| firstuse.spec.ts, recovery | A failed source check can be repeated. A crash and a wrong address lead back without losing the selection. Each short message stays for its full time |
| firstuse.spec.ts, accessibility | Skip link, titles, main landmark, and no axe-core violation or sideways scrolling in six views on wide and narrow screens in both themes. The SDK's own panel is left out |
| demo.spec.ts | The demonstration from an Arabic question to a report, and an Arabic report, with stored answers and live tool calls |

axe-core finds only part of all accessibility problems. No test with a screen reader was made.

## Account-free MCP check

With the application running on port 3000, run this command from the project root in PowerShell or a POSIX shell.

```sh
node --input-type=module -e "import { McpToolSource } from '@tensorpass/aiconnect'; const m = new McpToolSource('http://127.0.0.1:3000/api/mcp', 'manual', { announce: false }); console.log(await m.listTools()); console.log(await m.callTool('search_sources', { query: 'East Market', limit: 2 }));"
```

Expect all seven tools listed in README. The search result has `synthetic: true`, a total of four and two returned records, SL-101 and SL-102. The second record's primary hit starts at 00:12, with surrounding turns in passages. The Arabic report SL-108 also matches when the limit is raised. Try a term absent from the fixtures for an empty result.

| Argument | Contract |
| --- | --- |
| query | Required trimmed keywords, phrase or source ID, 1–100 characters |
| language | Optional en or ar |
| limit | Optional integer 1–8, default 5 |

## Context regression checks

Run the account-free check with each query below. The primary excerpt remains available. Inspect the ordered passages for context.

- `استهلاك المياه` should return SL-106 with the opening question at 00:00 and the matched-meter finding at 00:08.
- `noon output` should return SL-109 including the 90 MW reading at 00:13 and SL-114 reporting the developer's 120 MW claim.
- `SL-102` should return five segments through 00:51, with no truncation.

The contextual tests also send the three original keyword-oriented library suggestions verbatim through the real MCP client using an in-process HTTP handler. This tests retrieval only. It cannot predict which arguments a live model will choose.

## Phase 3 scope and evidence checks

For a manual scoped call, save the following as a local .mjs file in the project and run with Node against port 3000. The header travels separately from model arguments.

```js
import { McpToolSource } from "@tensorpass/aiconnect";

const scope = { mode: "selected", ids: ["SL-102", "SL-108"] };
const tools = new McpToolSource("http://127.0.0.1:3000/api/mcp?scoped=1", "review", {
  announce: false,
  fetch(url, init) {
    const headers = new Headers(init?.headers);
    headers.set("X-SignalLens-Scope", JSON.stringify(scope));
    return fetch(url, { ...init, headers });
  },
});
console.log(await tools.listTools());
console.log(await tools.callTool("get_statistics", {}));
console.log(await tools.callTool("search_sources", { query: "سوق الشرق" }));
console.log(await tools.callTool("get_transcript_segment", { sourceId: "SL-102", timestamp: "00:12" }));
```

Expect two sources, one in each language. The segment is Nadia Saleh's report of six open stations. A request at 00:11 must yield SEGMENT_UNAVAILABLE. A request for SL-105 must yield SOURCE_UNAVAILABLE. For UI verification, compare SL-105 and SL-108 in Selected sources and then uncheck both. The count should drop to zero. Current source follows reader changes. Each scope transition resets the draft.

| Automated layer | Verified behavior |
| --- | --- |
| research.test.ts | Six alias groups in both directions, literal Arabic fragments, all fixture paragraphs and timestamps, contradictory reports, ordering and counts |
| catalog.test.ts | Every tool's valid and invalid calls, mirrored output, scope override rejection, adjacent-turn limits, stale and missing headers, parallel SDK clients, output guards, size ceiling, salted tool envelopes and a scripted scoped turn |
| workspace.spec.ts | Chromium scope selector, actual scoped inventory requests, empty selection, reader updates, draft reset, mobile Arabic navigation and independent tab scope. The suite also calls all seven tools over HTTP with the official TensorPass client from the Playwright runner. |

Deterministic SDK sessions verify tool plumbing only. Checking that hostile text stays inside a tool envelope does not establish how a provider will respond to it.

## Phase 4 evidence checks

| Automated layer | Verified behavior |
| --- | --- |
| evidence.test.tsx, retrieval | Spelling and prefix variants return the same records as their standard forms. Tier order, ties, limits and rejection of partial words and IDs. Partial matches name their missing terms, rank last and stay out of the library search box |
| evidence.test.tsx, citations | Every fixture passage round-trips in scope and fails outside it. Wrong IDs, paragraphs, times and speakers, altered quotations (attached, separated by attribution or in sequence), lookalike IDs, conflicting reports, missing evidence, unsupported claims on real references and hostile source text |
| evidence.test.tsx, provenance | Results of all seven tools through TensorPass's client and the real route handler. Errors, statistics, altered text and identical text at another position do not count as retrieval |
| answers.spec.ts | The installed SDK panel sends a question, runs tools over HTTP within scope and renders checked references. Opening them keeps the conversation, draft and selection on desktop and mobile |

`answers.spec.ts` stores a dummy OpenRouter entry in an isolated browser context and answers the provider's address with fixed text. All other external requests are blocked. **These answers are written by the test.** They show how the app treats a given answer, never how often a model cites correctly.

To check by hand without an account, open **Ask AI**, then **Check a citation**.

| Input | Expected |
| --- | --- |
| `[SL-102 00:12 \| Nadia Saleh]` | Preview, and the button opens the highlighted segment |
| The same with `\| "eight open"` added before the bracket | Quotation differs from the original passage |
| `[SL-102 00:11 \| Nadia Saleh]` | No matching paragraph or segment start |
| `[SL-102 00:12 \| Omar Aziz]` | Missing or incorrect speaker |
| `[SL-101 §1]` in Current source on SL-102 | Source unavailable in this scope |

Search the library for `سوق الشرق`, `بسوق الشرق` and `East Market`. Each should list the same four sources in the same order.

## Phase 5 comparison and report checks

| Automated layer | Verified behavior |
| --- | --- |
| report.test.ts | Publication order from any input order and on ties. Refusal of cut-off, malformed, stopped, failed and withheld answers. All four evidence labels, fabricated, altered, misattributed and unretrieved references, single-source agreements, the 64-reference limit, wrong-language text. Scope of recorded evidence through the real tool. Complete and incomplete analyses: no tool call, a refused or unfinished call, a selected source never read or never cited, a summary alone, the wrong language. Snapshot isolation. Every section and reference in English and Arabic Markdown, warnings and escaping |
| report-store.test.ts | Merging with other tabs and unreadable entries. Five kinds of damaged list that no save, rename or deletion may overwrite. Recovery of intact reports with a copy, without room for one and with failed writes. Full and blocked storage |
| evidence.test.tsx | Follow-up provenance, one entry per passage, partial-match words, computed order below an answer, isolation of mixed-script text |
| reports.spec.ts | The whole workflow through the SDK with a scripted provider: selection, comparison, report, evidence and back, rename, copy, download, reload, delete, print, Arabic on a dark narrow screen, keyboard, no account, full storage. Failed, malformed, stopped and incomplete runs. A language change after an analysis, then a failed and a wrong-language run. Damaged storage, its recovery and the case without room for a copy. A new selection cannot replace an unsaved analysis or reach its tools |
| answers.spec.ts | A follow-up without tools credits the earlier turn, and a new chat forgets it |

The analyses in `tests/fixtures/analysis.ts` are **written by hand**. These tests show how the app treats a given analysis. They say nothing about how well a model writes one.

### Try it without an account

1. Check SL-102, SL-105 and SL-108 and choose **Compare**. Expect SL-108 (June 15), SL-105 (June 18) and SL-102 (June 21), in that order, with their original passages.
2. Open a passage, then use **Back to the comparison**. Check a seventh source in the library and confirm that **Compare** is disabled with an explanation.
3. Reload. The three sources stay. **Connect AI to compare** opens the account picker and nothing is generated.

### Damaged storage, without an account

1. Open the browser's developer tools on the app and run `localStorage.setItem("signallens.reports.v1", "[{broken")` in the console. This replaces the saved reports of that browser, so use a clean profile.
2. Reload and open **Reports**. Expect a warning, **Recover reports** and **Download damaged data**.
3. Choose **Recover reports**. Expect “0 reports recovered” and a kept copy that can be downloaded or deleted.

### Live check with your own account

This uses your account's credits. Never share credentials. Record what happens in [LIVE_TEST_RESULTS.md](LIVE_TEST_RESULTS.md), including failures.

| # | Do this | Expect |
| --- | --- | --- |
| 1 | Compare SL-102, SL-105 and SL-108 in English | Six stations against eight appears as a conflict, with references for both and no winner. No statement about which report came first |
| 2 | Open every reference marked **References matched** | The passage is highlighted. Decide whether it supports the statement |
| 3 | Generate the report, rename it, download it and open the file | All eight sections, the timeline in the order above and every warning seen on screen |
| 4 | Choose Arabic. Before comparing again, look at the buttons | **Compare in Arabic** and **Save English report**, but no **Generate report** |
| 4b | Compare in Arabic and generate a second report | Arabic text laid out right to left. English quotations unchanged |
| 5 | Print each report to PDF | The whole report without menus or buttons |
| 6 | Clear the selection, select SL-104, SL-106 and SL-110 and open the first report | The first report is unchanged |
| 7 | Compare SL-104, SL-106 and SL-110 | 12 percent and 3 percent attributed to the right sources, and no claim that the tariff caused the drop |
| 8 | Start a comparison and press **Stop** | Nothing is created. The next run works |
| 9 | Ask a question in Ask AI, then “Who said that?” | The follow-up's reference is either retrieved again or marked as retrieved earlier |

If the app says that the answer was cut off, not in the expected format or incomplete, note the provider, the model and the reasons shown, and try once more. If a good answer is called incomplete, record that too. It would mean that the rule is too strict.

## Workspace regression checks

The pure state tests cover invalid and stale browser data, duplicate IDs, cross-filter selection, shared URLs and separation of navigation from bookmarks. Playwright uses isolated contexts. It verifies persistence through reload, history navigation after saving, clipboard output, unknown IDs, quota failures, keyboard focus, mobile selection and Arabic RTL deep links. The clipboard permission is granted only in the isolated test context.

To repeat the workflow manually, check SL-101, switch to Video transcripts and check all visible results. Expect six selected and five visible. Save the set and open Selected. Remove one check, reload, and verify that five remain selected and six saved. Copy a source link and open it in a new private browser window on the same server. Only that source should carry over.

## Separate manual live check

This optional check uses an account already connected through the SDK and may consume credits. Never share credentials or store them in the project. No automated run uses a live provider. The one manual session is recorded in [LIVE_TEST_RESULTS.md](LIVE_TEST_RESULTS.md).

1. Open Ask AI. Confirm the provider shown corresponds to the chosen account.
2. Ask “How do reports about East Market differ?” Check for tool activity, streamed text and matching source IDs. Compare the answer with SL-101, SL-102, SL-105 and SL-108. Repeat with only SL-105 and SL-108 selected. Verify that the model uses only in-scope evidence. Return to Entire library before the next step.
3. Ask “بحسب المصدر SL-103، كم ميغاواط سلّمت محطة شمس الوادي للشبكة عند ظهر الثلاثاء بحسب مدير التشغيل، وكم تبلغ قدرتها المركبة بحسب المطور؟” Check for ٩٠ ميغاواط delivered at noon according to the operations manager and ١٢٠ ميغاواط of installed capacity according to the developer. SL-103 does not provide a meter reading. Ask about a topic outside the samples and check whether the model acknowledges missing evidence.
4. Switch to Current source on SL-106 and check that the model distinguishes the question at 00:00 from the finding at 00:08. Stop an in-progress response. Verify that a new turn works. Disconnect the account and verify that no answer is simulated.
5. For each answer, check that references use the requested format and appear below it. Open every one. Decide yourself whether the passage supports the claim, since the app does not.
6. In Entire library, ask “Did all eight coastal rail stations open?” The answer should attribute the conflicting accounts to SL-101, SL-102, SL-105 and SL-108 without declaring a winner. Ask “Did the tariff cause the drop in water use?” It should report the board's claim in SL-104 and the limitation in SL-110 §3.
7. Ask for a direct quotation in English and in Arabic. Check for **Quote matched** and note any warning on a correct quotation.
8. Ask a follow-up that needs no new tool call. A reference to earlier evidence should show **Retrieved earlier in this chat, not for this answer**.
9. Watch a long answer stream. Note any distracting flicker in the reference list. Stop one midway and check that its references are reported as unchecked.
10. Record SDK and provider model versions, date, inputs, tool calls, supported and unsupported claims, failures and cancellations separately. This checklist is exploratory. The evaluation dataset is in [evals](evals/README.md). Do not report a score from the automated tests.
