# SignalLens architecture

## Phase 0 research record

Reviewed the [upstream repository](https://github.com/tensorpass/aiconnect/tree/841f7a6100c72c461f9514d595bab7363bd655b0), its [Next.js example](https://github.com/tensorpass/aiconnect/tree/841f7a6100c72c461f9514d595bab7363bd655b0/examples/nextjs), [contribution guidelines](https://github.com/tensorpass/aiconnect/blob/841f7a6100c72c461f9514d595bab7363bd655b0/CONTRIBUTING.md), [product overview](https://tensorpass.app/) and [engineering role](https://tensorpass.app/careers/ai-engineer). The review focused on browser-owned account choice, streaming, MCP interoperability, guard boundaries and testable failure modes. Upstream was read only.

Both installed TensorPass packages are pinned to **0.1.27**. Checked the distributed client, provider, connection-state, module, attachment, guard, MCP source and tool-loop declarations against their use here. Relevant upstream implementations and tests include the following.

| Area | Files under the upstream packages directory | Effect on SignalLens |
| --- | --- | --- |
| Lifecycle | core/src/client.ts, react/src/AiConnectProvider.tsx | A lazy React initializer supplies one client per mounted provider. The provider subscribes to browser connection state and uses a checking snapshot during server rendering. |
| Conversation | react/src/modules/AiChatPanel.tsx, react/src/modules/parts/useModuleChat.ts, react/src/useAiChat.ts, react/src/chatRun.ts | The panel uses the same hook machinery as useAiChat. It owns conversation restoration, connection prompts, activity, retry and stop. Closing the panel hides it. Use Stop to cancel an active turn. |
| Execution | core/src/toolLoop.ts, core/src/mcpToolSource.ts, core/src/mcpToolSource.test.ts | runConversation forwards text deltas, executes requested tools and feeds results into subsequent steps. The relative MCP address is resolved by the browser. |
| Failure | react/src/useAiChat.test.ts, core/src/missingSiteKey.ts | Cancellation uses AbortSignal. SDK UI reports failures and handles interrupted turns. Without a public key, wallet and OpenRouter paths remain available. |
| Guards | core/src/guards, examples/nextjs/lib/chatPolicy.ts, examples/nextjs/app/api/mcp/route.test.ts | SDK envelopes separate source text from instructions. Validate and check tool results on the server as well. |

The public key enables additional web sign-in, free-answer and discovery features. The SDK can announce qualifying same-host HTTPS MCP endpoints for a keyed site. This build has no key by default and runs locally over HTTP. No server-side provider credential is used.

## Phase 3 contract review

On 26 December 2026, checked upstream main at the revision above, npm releases, the [MCP tools guide](https://tensorpass.app/docs/guides/mcp-tools) and [SDK guard documentation](https://tensorpass.app/docs/modules/guards). Core and React 0.1.27 remained current. Verified the installed McpToolSourceOptions.fetch and announce fields, AiModuleProps.tools, footer, suggestions, toolLabels and guards, panel open controls and the SDK implementation of useConversationKey. No private SDK APIs are called.

## Boundaries

```text
src/lib/sources.json → collectionSchema → server page → Workspace + Reader
                               ↓
                       stateless MCP route ← browser McpToolSource
                               ↑                       ↕
                     seven read-only tools      AiChatPanel + guards
                                                       ↕
                                           visitor's account / provider
```

The server page passes the validated public collection to the browser. A shared lexical matcher handles case, Unicode normalization and Arabic vocalization in both environments. The reader displays original strings with React text rendering, language metadata and directionality. The workspace stores local preferences separately from SDK-managed chat and sign-in state.

## Phase 2 navigation and storage

- `src/lib/workspace.ts` holds the schema and pure filtering, link and selection helpers. `active` is a single reader target. `selected` is a working set independent of `saved`. Selecting visible rows preserves hidden checks. Bulk save is a set union. Clearing a selection never removes bookmarks.
- `useWorkspace` hydrates after server rendering and gates writes until restoration. The versioned localStorage entry `signallens.workspace.v1` includes filter text, so treat it as local browsing data. Schema recovery handles corrupt preferences. Restored IDs are deduplicated and checked against the corpus. Storage failures keep the React state usable with a notice. Concurrent tabs use last-write-wins.
- Direct links use `?source=SL-106`. The target wins over conflicting local filters. Unknown IDs show a notice and are removed from the URL. Explicit opens push a history entry. Other navigation updates the current entry. Back and Forward restore navigation without rolling back saved or checked IDs. Copying a link strips unrelated parameters and fragments.
- Keyboard navigation uses native buttons and checkboxes. In narrow views opening a source moves focus to the reader and the back control restores list focus. The provider remains mounted across view changes. A scope change replaces just the conversation panel and its tool source.

The interactive boundary is in `src/components`. Inter is served locally. Tailwind utilities handle alignment and sizing, while CSS variables define surfaces, text, controls and TensorPass theme tokens. Local UI wrappers compose Radix dialogs, menus and tooltips. The screenshot set covers responsive changes to the navigation and reader.

## Scoped research

The mode is component state, initially Entire library. Selected sources uses the checked IDs, including hidden rows. Current source uses only the active reader ID. A missing target gives an empty scope. The app never infers a scope from a prompt or an outlet, language or search filter.

The panel passes an official McpToolSource through the tools prop. Its fetch callback preserves request options and supplies an immutable X-SignalLens-Scope header for every request, including discovery. The header is separate from tool parameters and contains one JSON object. Examples follow.

```json
{"mode":"library"}
{"mode":"selected","ids":["SL-102","SL-108"]}
{"mode":"current","ids":["SL-106"]}
```

The browser targets `/api/mcp?scoped=1`. A dropped, malformed or oversized header, repeated or unknown ID, more than 64 selected IDs or more than one current ID yields HTTP 400. Empty arrays represent no evidence. A bare `/api/mcp` without a header retains full public-library compatibility for direct clients. Supplying a header there also restricts the request. The scope is a research filter over a public dataset, not user authentication. A direct caller can choose a different filter.

The server passes only the filtered array to a fresh MCP server for this request. No caller state is stored globally. An inaccessible source and an unknown source return the same error. A comparison fails in full if any requested ID is unavailable. Extra tool fields, including scope overrides, fail strict input validation.

The panel key includes the mode and sorted effective IDs. A change unmounts the old SDK chat, stops its work and cancels the pending inventory check. The SDK computes a tab storage key once from panel variant and system instructions. A per-mount random conversation label in the instructions prevents restoring an earlier transcript, including after a page reload or returning to an earlier scope. This label is not a credential. The SDK can still keep earlier records in tab storage. The scope choice is never persisted. Phase 2 bookmarks and checkboxes remain local to the browser origin. Closing and reopening a mounted panel preserves its chat.

On open, the panel discovers the tools and checks get_statistics against the expected IDs. This local request requires no model. It displays the verified count or a verification warning. The server filter applies independently of this UX check.

## MCP request path

1. Accept a POST to `/api/mcp`. If sent, Origin must match the request scheme and host. This is a browser safeguard, not authentication. Public clients without Origin can call the endpoint.
2. Apply 90 requests per 60-second fixed window across this server process. Ignore forwarded addresses. The official MCP SDK 1.32.3 Web Standard transport enforces a 16 KiB body cap.
3. Create a server and transport per request. No session ID is issued. Short reads use JSON responses and the server closes after handling each request. GET and DELETE return 405. Provider response streaming is independent of this transport choice.
4. Each of the seven tools uses a strict input and output schema. The handler checks the parsed result, caps its serialized UTF-8 payload at 96 KiB, and applies TensorPass checkToolResult before emitting equivalent text and structuredContent. The SDK also validates against the advertised schema. The two representations duplicate that payload on the wire.
5. Invalid arguments use the official MCP SDK's tool errors. Lookup failures use SOURCE_UNAVAILABLE, NOT_A_TRANSCRIPT or SEGMENT_UNAVAILABLE. A source kept back by the content guard gives SOURCE_WITHHELD with its ID. Output failures use INVALID_EVIDENCE, RESULT_TOO_LARGE or RESULT_WITHHELD. Unexpected execution errors return TOOL_FAILURE without details. Empty searches and timelines return empty arrays.

## Evidence and bilingual retrieval

The reader and search tool share the same matcher. `src/lib/entities.ts` groups English and Arabic place and project names without IDs, expected counts or answers. Normalization applies to search keys only. See Phase 4 below. Both literal and alias matches are considered. A multiword fallback needs every significant token across the source fields, or two thirds of them for a labeled partial match. No machine translation, vector search or claim extraction is involved.

`src/lib/evidence.ts` constructs references from original records. Full sources preserve every paragraph (up to 12) or speaker turn (up to 20). Segment lookup requires an exact timestamp. Comparison returns two to six complete records plus deterministic topic overlap, languages and publication order. Timeline orders up to 16 publications by date and ID with bounded excerpts. It does not date the reported events. Statistics counts the scoped records and includes each contributing reference, bounded to 64 records. No tool generates narrative conclusions. The model is instructed to treat source content as data, use returned evidence, distinguish conflicts and acknowledge missing information.

## Bounded search context

Each result keeps the original excerpt and optional timestamp for existing clients. Read the ordered passages array for evidence. Direct matches take priority, then nearest neighbors, preferring the following passage on ties. Metadata-only hits start at the beginning. Each source returns at most five unique positions with original text and either an exact timestamp and speaker or a one-based paragraph number. The truncated flag means some passages were omitted. Narrow the query before drawing conclusions. Up to eight sources, five passages each and 1,000 characters per passage are allowed. The output check also verifies that the primary excerpt appears in the returned context and that passage types match the medium.

## Phase 4 retrieval ranking

`rankedSources` in `src/lib/search.ts` serves the library search box and `search_sources`. `get_timeline` uses the same matcher but orders by publication date. Each match has one `matchedBy` tier, returned to the model. Lower tiers never outrank higher ones.

1. `source_id`: the whole query is one source ID. Partial IDs match nothing.
2. `title`: the full phrase is in the title.
3. `passage`: the full phrase is in one passage.
4. `metadata`: the full phrase is in the publisher or topic.
5. `terms_in_passage`: one passage holds every significant term.
6. `distributed_terms`: the record holds every significant term across its fields.
7. `partial_terms`: the record holds at least two significant terms and two thirds of them. `unmatchedTerms` names the rest in normalized spelling.

Ties go to the newest date, then the lowest ID. Ranking runs before the limit, so `total` counts all matches. Grammar words such as “how” and “في” cannot support a match alone and are never reported as missing. The library search box leaves out partial matches because its list cannot show which words are missing. There is no score, embedding or per-source rule. The alias groups, two short word lists and one output/export/delivered synonym group are the only vocabulary. They name no record or answer.

| Search key step | Example |
| --- | --- |
| NFKC, case, vocalization, tatweel and invisible controls | سُوق and سوق |
| Alef, yeh, Persian yeh and kaf, ة and ه | محطه and محطة |
| Arabic and Persian digits | ٩٠, ۹۰ and 90 |
| Attached و ف ب ك ل and ال, including لل | بسوق الشرق and سوق الشرق |

Prefixes are removed only when the remaining whole word matches the other side, or when both words carry an explicit definite article. The matcher has no morphological analyzer, so a word that naturally begins with one of these letters can still match a shorter one, such as فكرة and كرة.

## Phase 4 citation checks

```text
turn.answer ─→ checkAnswer ─→ checkReference(scope rows) ─→ previews below the answer
turn.tools  ─→ turnEvidence (tool output schemas) ───────→ retrieved on this turn?
preview button ─→ open(id, passage) ─→ Reader highlight, scroll and focus
```

- **Reference** (`src/lib/citations.ts`). The source must be in the active scope. The paragraph number or segment start must exist exactly, and a transcript speaker must match. Nearby times are never substituted. Lookalike hyphens or digits and unclosed brackets are flagged. Sources in scope that are only named share one notice that lists every ID.
- **Quotation.** A quotation inside the brackets or touching the reference must be verbatim, apart from a final comma or period inside the quotation marks. Others on the same line produce a warning. The complete title or publisher of the cited source is read as its name, not as a quotation. A difference in capital letters is still an error, and the message says that it is the only one.
- **Retrieval** (`src/lib/turn-evidence.ts`). Tool results are parsed with the server's output schemas. The same source, position, text and speaker must appear in a passage returned on this turn. A passage from an earlier turn of the same chat is labeled as earlier and counted separately. A later turn never vouches for an earlier answer, and a new chat starts empty. If only partial search matches returned the passage, the missing words are shown. Errors, withheld results and statistics cannot attest to a passage.
- **Claims.** Every result says that claims remain unverified. Failed or stopped answers show no checked references. Blocked answers show none at all.
- **Limits.** Up to 32,000 characters and 64 distinct references per answer. That covers every sample passage in a six-source comparison, cited with and without a quotation. Exceeding either is stated.

The panel uses the documented `renderToolResults` and `footer` props of `AiChatPanel`. Navigation goes through `useWorkspace.open`, which adds a history entry when the source changes and leaves checks, saves and the mounted panel alone. The highlighted passage is not stored or added to copied links.

SDK 0.1.27 has two constraints here. It has no hook for rendering parts of the answer text, so references are links below the answer and stay plain inside it. It also does not tell `renderToolResults` whether a turn is still streaming, so a half-written reference can briefly appear as incomplete. An upstream answer-rendering hook and a live flag in `ToolResultsContext` would address both.

## Phase 5 comparison and reports

```text
selection → comparison (own source list) → useAiChat + scoped McpToolSource → JSON answer
source records → metadata, passages, order            ↓ parseAnalysis (strict, all or nothing)
                                  tool results → checkAnalysis (Phase 4 checker, 64-reference limit)
                                                       ↓ missingParts (complete or incomplete)
                       createReport: sources + AI text + retrieved passages, copied once
                                                       ↓ reportDetails
                                        preview · print · Markdown · copy
```

**SDK use.** `useAiChat` is exported and typed by the installed React package 0.1.27. It runs the same tool loop, guards, cancellation and sign-in handling as the panel, and exposes each turn's tool results. It has no response-format option, so the instructions describe a JSON object. The app accepts the object alone or surrounded by a remark or code fence, and never repairs it. An answer that is cut off, malformed, stopped, withheld or failed produces no analysis. A failure after tools have run leaves the turn unmarked, so the hook's error is checked too. A failed retry keeps the last complete analysis.

**Complete or incomplete.** `missingParts` lists what a well-formed answer lacks: a selected source with no retrieved passage, a selected source that no statement cites with a valid retrieved reference, claims, agreements and conflicts that together cite fewer than two sources, or text mostly in the wrong language. `createReport` refuses anything incomplete, and the screen offers no button for it. The screen keeps the last complete analysis and the last incomplete answer apart, so an incomplete retry replaces nothing and can still be read in full. The same function runs on stored reports, which marks those saved before Phase 5.1. The rule counts citations. It does not judge them.

**Language.** Each analysis keeps the language it was requested in, and its report has the same one. If the selector differs, the only report action names the earlier language.

**Scope.** The comparison holds its own IDs, separate from the checkboxes. Its tool source is created once for those IDs with the Phase 3 scope header. A new set of sources remounts the component, which cancels a running generation and creates a new scope and SDK conversation. Opening a passage only hides the comparison, so the analysis survives. The analysis itself is not stored and is lost on reload. Generate a report to keep it.

**What is deterministic.** Publisher, date, language, type, passages, order, timeline, evidence list, appendix and all counts come from the source records through `byPublication` and `sourceEvidence`. The AI supplies the summary, findings, claims, agreements, conflicts and gaps. Its instructions forbid dates and order, but the app cannot detect such a sentence if a model writes one.

| Label | Rule |
| --- | --- |
| References matched | At least one reference, all of them valid and retrieved, and no note below |
| Check references | Some reference is invalid, unretrieved or beyond the limit, or a note applies |
| No supporting passage | No valid reference |
| AI observation, no passage cited | A gap without any reference |

The notes cover quoted words missing from the cited passages, an agreement whose evidence comes from one source, and a claim that cites a source other than the one it is listed under. References written into the text are checked as well. Claims for sources outside the comparison are left out and named. Text mostly in the wrong language makes the analysis incomplete.

**Storage.** `signallens.reports.v1` holds the reports of this browser. Every write starts from the stored list, so another tab's report survives. Entries that fail the schema are counted, reported and kept. If a write fails, the tab holds only its own changes, shows them over the stored list and adds them to the next write. If the list itself cannot be parsed, no save, rename or deletion writes to it. Recovery is a separate action: it copies the raw text to `signallens.reports.v1.damaged-N`, checks the copy, collects every whole object that passes the report schema, then writes the new list. If either write fails, the original stays and the copy is removed. When there is no room for a copy, recovery without one is offered only after the data has been downloaded. If the library's copy of a source later differs from the report's, the report says so and keeps its own text.

**Export.** The Markdown file is built from the same derived data as the preview. Generated and source text is escaped. Valid references are written in the exact form the checker accepts. Arabic reports are wrapped in `<div dir="rtl">`, which viewers that strip HTML ignore. Print styles hide the workspace, use light colors and let the report flow over pages.

**Text direction.** App components set direction from the known language of a source or report, not from the first letter, and isolate runs of the other script. The SDK still lays out its own chat answers.

## Phase 6A evaluation

The evaluation lives in [evals](evals/README.md) and is a separate Next.js site for local use. It imports the application's instructions, guards, scope, tools and reference checks, and the application imports nothing from it. A test compares the request wording of both. Cases with planted instructions use the same tools over a second list of sources, behind their own route. Whether a run is scripted, and which code and cases it belongs to, is decided by the server and not by the page.

## Phase 6B.1 reliability

**Withheld sources.** The server checks every source in scope before a tool runs. One whose text holds a secret or the name of a tool is kept back as a whole. The other sources are returned, and `withheld` lists the IDs that would have matched. Reading such a source directly gives SOURCE_WITHHELD. Statistics still count it, because counts reveal nothing. The finished result is checked once more, and the SDK's check of the answer is unchanged. The reader sees the IDs below an answer or in the notice of an incomplete comparison.

**Limits.**

| What | Limit | Afterwards |
| --- | --- | --- |
| One request to the tools | 15 seconds | One repeat, since every tool only reads. Then the model gets the reason. A refusal, such as the call quota, is not repeated |
| A comparison | A notice after 2.5 minutes, stopped after 5 | A message and **Try again**. A finished analysis stays. The longest measured comparison took 129 seconds |
| An Ask AI answer | Set by the SDK | See below |

**Ask AI has no limit of its own.** `AiChatPanel` accepts a question through its handle but offers no way to stop an answer. The app would have to replace the panel or operate its buttons, and does neither. The SDK ends a web account's answer after five minutes without data and a local TensorPass app's after one minute without a sign of life, if the app supports that. Other connections run until the reader presses **Stop**.

**Stopping.** The SDK reports a stopped tool call to the server as a message and leaves its request open. `scopedTools` reads the ID in that message and ends the request.

**One request, from start to end (6B.2).** `fetch` is finished when the headers arrive, and the SDK reads the body afterwards. `scopedTools` therefore reads a copy of the body to the end before it hands the original response to the SDK. Until then the request can be stopped, the 15 seconds run, and a body that stalls or breaks off counts as a lost request. The timer, the listeners and the entry for the request are removed however it ends. The wait ends at once even if the connection does not react to the signal. Nothing is repeated after a stop, and neither is the stop message. This suits the route, which answers with one small JSON body. An endless stream would never be handed on.

**Trying again.** An unreadable comparison is neither repaired nor repeated by itself, because each attempt uses the reader's account. **Try again** keeps the language of the failed attempt and, after an unreadable answer, adds one sentence about valid JSON to the request.

**Instructions.** `evidenceRules` in `src/lib/policy.ts` is shared by the chat and the comparison. It covers roles, attribution, agreement, contradiction and dates in general terms. These are requests to a model. The app does not detect when one is ignored.

## Phase 7 first use and recovery

- **Examples.** `src/lib/examples.ts` holds three comparisons for a first visit. Each covers one topic in both languages, with sources that disagree. The texts are written by hand from the sources, a test compares their figures, and they never reach the AI. An example sets the compared sources. It fills the selection only if that is empty.
- **Introduction.** The card below the source list belongs to the stored workspace (`welcome`). It goes away when closed or when another screen is opened, and appears after hydration in the list's own space, so the page does not move.
- **An unsaved analysis** exists only in memory. While one is running or has no report yet, the browser asks before the page closes. The listener is removed with it.
- **Failures.** `error.tsx` replaces the workspace, `global-error.tsx` the whole document and `not-found.tsx` a wrong address. They touch no stored data. **Open the library** uses a source link, which always leads to the library, even if the stored screen caused the failure.
- **Short messages** share `useNotice`. Before, the timer of an earlier message could remove a later one too soon.
- **Structure.** One main landmark, a link to skip the navigation, a title per screen and a main heading in the report list. A browser test checks six views with axe-core on wide and narrow screens in both themes. It leaves out the SDK's own panel and the rule for one main heading per page, which the narrow source list does not meet.
- **Loading.** The illustrations are one WebP file of 256 kB instead of a PNG of 3.1 MB, and are requested with the page.

## Notes on AI Connect 0.1.27

Found while building with the installed version. None of it is worked around by changing the package or its interface.

| Observation | What SignalLens does |
| --- | --- |
| The MCP client first tries a newer protocol version and an event stream. A stateless server on MCP SDK 1.32 answers 400 and 405, and the client goes on normally | Nothing. The browser console shows two failed requests when the panel opens |
| When a tool call is stopped, the client reports it to the server but leaves the HTTP request open | `scopedTools` ends that request through the documented `fetch` option |
| `AiChatPanel` has no supported way to stop an answer from outside | No time limit of its own for Ask AI |
| `useAiChat` has no option for a response format | The instructions describe a JSON object, which is validated and never repaired |
| The panel cannot render parts of an answer | References are links below the answer and stay plain text inside it |
| `renderToolResults` is not told whether the answer is still arriving | A half-written reference can briefly look incomplete |
| Chat history is keyed by panel variant and instructions | A random label in the instructions keeps chats of different scopes apart |
| Without a site key the SDK writes one warning to the console | Nothing. It is expected |

A stop method on the panel handle, a live flag in `ToolResultsContext`, a hook for rendering answer text and a response format would each remove one of these.

## Trust and limitations

The source library is public by design. The route has no mutation, arbitrary URL fetch, SQL or file path input. Do not add private material without redesigning distribution, authentication, authorization and storage. The rate limiter is process-local and shared by all clients. Production needs a trusted ingress, shared enforcement and explicit host configuration.

Questions pass through the SDK guard with a 1,600-character cap. Attachments and tool images are disabled. The prompt requires attribution to returned evidence, explicitly treats content as untrusted and asks for gaps and disagreements. Denied text is screened server-side. These measures cannot prove that a model follows instructions or that a citation supports a claim. Phase 4 checks references, not claims.
