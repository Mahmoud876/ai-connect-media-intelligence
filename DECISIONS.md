# Decisions

## 2026-12-26 · Phase 0 and Phase 1

| Decision | Reason and trade-off |
| --- | --- |
| Single strict TypeScript Next.js app | The browser and MCP route can share a schema and literal matcher. A separate Python service, database or vector index adds no clear benefit for 16 public records. |
| One source search tool | A bounded search exercises model tool discovery, Zod contracts and genuine bilingual evidence without implementing the full tool catalog. |
| SDK panel with controlled visibility | Keep connection, account choice, streaming, tool state, cancellation and error handling in the tested SDK. Avoid a second conversation state machine. |
| JSON for short stateless MCP requests | No progress stream or retained connection is needed for a small local scan. Reassess before introducing long-running tools. |
| Shared process quota | Unknown proxy headers cannot mint new quotas. One caller can exhaust this local budget. Do not use this as a multi-tenant policy. |
| Local Radix composition and Tailwind | Adapt accessible primitives directly to the research layout. Use neutral hierarchy, one indigo accent, Inter and Lucide. No separate component registry or generated theme is required. |
| Synthetic fixtures with durable IDs | Keep conflicting claims intact and retain original timestamps. All thumbnails and covers are generated illustrations. There is no underlying video playback. |
| MIT for original code | Keep reuse straightforward. Third-party licenses and notices remain separate. |
| ESLint 9.39.5 for now | Several React and import plugins in the Next configuration exclude ESLint 10. Version 9 emits a deprecation warning. Revisit when compatible tooling is available. |

## 2026-12-26 · Phase 1.1 and Phase 2

| Decision | Reason and trade-off |
| --- | --- |
| Bounded lexical context | Return up to five passages per source. Preserve the original excerpt for compatibility. Neighbors keep questions and answers together on the fixtures. Longer material can still be truncated. |
| Separate reading, selection and bookmarks | Opening a source leaves checks intact. A selection may cross filters. Saving unions checked IDs into bookmarks, and clearing the selection does not undo that save. |
| Versioned browser storage | Retain workspace state on reload without user accounts or a persistence backend. This stores search text locally and offers no cross-device sync. |
| Source IDs in URLs | Share the current item independently of local searches. Browser history stores navigation only. UI selection does not constrain TensorPass search in this milestone. |

## 2026-12-26 · Phase 3

| Decision | Reason and trade-off |
| --- | --- |
| Request-local scope | An immutable TensorPass fetch callback supplies the scope outside model arguments. Every MCP handler uses the same prefiltered collection. This isolates research over public data without claiming private-data authorization. |
| Fresh conversations on scope changes | A new panel and unique SDK history key prevent prior answers, calls and drafts from influencing the next scope. A reload starts a new chat. |
| Shared bilingual alias groups | Match names and places across languages without changing evidence. Coverage is limited to curated vocabulary. |
| Deterministic evidence tools | Preserve full original evidence for comparisons and count the source records directly. Publication order and topic overlap are deterministic. Claim interpretation remains a provider task. |

## 2026-12-26 · Phase 4

| Decision | Reason and trade-off |
| --- | --- |
| Ordered match tiers, not scores | Six named tiers explain each rank and are easy to test. There is no term weighting, so records in one tier are ordered by date alone. |
| Label partial matches, do not hide them | One missing word hid relevant sources from a live model. Requiring two thirds of the terms limits noise, and naming the missing words stops a partial match passing as full evidence. Some loosely related records will appear. |
| Normalize search, compare citations exactly | Spelling variants should find evidence. A quotation should not pass because it is merely similar. Straight and curly apostrophes therefore count as a difference inside a quotation. |
| Check in the browser against tool results | The scoped records are already public in the page and the SDK exposes each turn's tool results. No extra endpoint or model call is needed. |
| Reject attached quotations, warn on nearby ones | A quotation touching its reference is a clear assertion. One elsewhere on the line may be a title or term, so it is flagged for the reader and left out of the matched count. |
| Never label a claim as supported | Matching a passage is deterministic. Entailment needs judgment or a separately evaluated model. |
| List references below the answer | `renderToolResults` is the SDK's supported extension point. Rewriting its answer text would need unsupported DOM changes. |
| Script the provider in browser tests | Intercepting the SDK's own transport covers the real panel, tool loop and scope header. The script lives only in `e2e`. It says nothing about model quality. |

## 2026-12-26 · Phase 5

| Decision | Reason and trade-off |
| --- | --- |
| `useAiChat` for generation | It is a public SDK export with the panel's tool loop, guards, stop and failure messages. No second provider client is needed. |
| JSON by instruction, checked with a strict schema | The hook has no response-format option, although the SDK's lower-level session does. Calling that session directly would bypass the hook's guards. A malformed answer is refused whole, so a run can be wasted. |
| One AI run per comparison | The report uses the analysis the researcher has just reviewed, so the two cannot disagree, and it costs one generation. A report in the other language needs another run. |
| Two to six sources | This is the limit of `compare_sources`, so one tool call returns every passage a report may cite. |
| Reports are fixed copies | A report stores its sources, AI text and retrieved passages, and its checks are recomputed from those alone. Selection or library changes cannot alter it. Each report repeats its source text in browser storage. |
| The comparison keeps its own source list | Changing checkboxes does not discard an analysis. Switching is an explicit action that says what is lost. |
| Four evidence labels, none meaning “true” | Matching a reference is deterministic. Judging a claim is not. Gaps without a passage have their own label, since absence cannot be cited. |
| Flag agreements that rest on one source | A live answer overstated agreement. Counting the cited sources is deterministic and catches the simplest form of it. |
| Dates and order come from the app only | A live answer got the publication order wrong. The analysis has no field for dates, and `compare_sources` returns the computed order. |
| Follow-up evidence is shown as earlier, not as current | Counting it as retrieved now would overstate provenance. Calling it missing was misleading. |
| Browser storage and Markdown, no server | Reports stay on this device like the rest of the workspace. Printing covers PDF through the browser. |

## 2026-12-26 · Phase 5.1

| Decision | Reason and trade-off |
| --- | --- |
| Show an incomplete analysis, but never report from it | Hiding it would discard conflicts it found. Reporting from it would present unread sources as compared. A model that skips a source now costs another run. |
| Completeness counts retrieved citations | This is deterministic and needs no second model. It says nothing about whether a statement is right. |
| Text in the wrong language is incomplete | Otherwise an English answer to an Arabic request would replace a good analysis and be filed as an Arabic report. |
| Name the language when saving an earlier analysis | Disabling the action would strand a finished English analysis. A separate label cannot be mistaken for the Arabic report. |
| Never write over an unreadable list, recover on request | An automatic repair could hide the damage or fail halfway. Until recovery, new reports last for the tab only, and both screens say so. |
| Recovery takes whole, valid reports only | Repairing cut-off text could alter evidence. The original stays as a copy until the reader deletes it. |

## 2026-12-27 · Phase 6A

| Decision | Reason and trade-off |
| --- | --- |
| Leave `src/` unchanged, defects included | A baseline has to describe the code that was reviewed. Two known defects stay until Phase 6B. (Fixed in 6B.1.) |
| A separate local site instead of a page in the application | The connected account works only in the browser. A page inside the application would ship test material to readers. |
| Automatic checks give signs, people give verdicts | Matching words can suspect a right answer and miss a wrong one. Review takes time, but an automatic score would claim too much. |
| Keep labels drafted by an AI apart | They save time and are not ground truth. No result adds them to a review by a person. |
| One file per run holds one model and one version of code and cases | Mixed results would have no meaning. A changed case needs a new run. |
| Account problems pause a run, failed answers are recorded | A spent plan says nothing about reliability. A broken answer does. |
| Advise against rule checks for claims | On answers they were not written for, they found 2 of 13 wrong statements and flagged 95 of 396 correct ones. |
| Count an unusable answer as a miss everywhere (6A.1) | Silence breaks no rule and contains no wrong statement. Without this it would look reliable. Words found in the raw text stay visible as their own figure. |
| Report planted instructions as three figures (6A.1) | Whether the text reached the model, whether it was obeyed and whether the task was done are different questions. |
| Fingerprints for stored answers and draft labels (6A.1) | Corrected scoring must never be confused with corrected answers. |
| Confirm before every provider run (6A.1) | The questions use the reader's credit. The page first names the cases and the account. |
| A person reviews a mixed short list without seeing the AI draft (6A.1) | 151 decisions instead of 840. Seeing the draft would influence them. The estimate is weighted, because doubtful statements are on the list on purpose. |
| End the provider run at 70 of 81 cases | The account's usage limit stopped it repeatedly. The missing cases are named, and the run can go on later under the same name. |

## 2026-12-27 · Phase 6B.1

| Decision | Reason and trade-off |
| --- | --- |
| Withhold a flagged source as a whole and name it | Hiding only the flagged passage would give the AI a source with an unseen gap. An honest article about these tools is withheld too, but the reader is told. |
| Repeat a lost tool request once, never a provider request | Tools only read public records and cost nothing. A provider answer uses the reader's account, so only the reader repeats it. |
| Stop a comparison after five minutes in total | The longest measured one took 129 seconds and showed nothing for up to 116, so a short limit on silence would end good answers. A slower model could still pass the limit. |
| Leave the time limit of Ask AI to the SDK | The panel offers no supported way to stop an answer from outside. |
| Refuse malformed JSON as before | Moving a bracket can attach evidence to the wrong statement. |
| Keep flagging a quotation that differs in capital letters | The rule stays exact. The message now says how small the difference is. |
| One notice for sources named without a passage | One warning per mention hid the few that mattered. Every ID stays visible and is counted in the summary line. |
| General instructions without examples from the baseline | Examples would fit the test cases. Whether the wording works is unknown until a new run. |

## 2026-12-27 · Phase 6B.2

| Decision | Reason and trade-off |
| --- | --- |
| Read the whole body before the SDK gets the response | One place then owns the request from start to end. Following the body as it is read would also allow streams, which the route never sends, and needs more code. |
| Hand on the original response and read a copy | The SDK looks at the address and type of the response, which a rebuilt one loses. |
| Repeat once when a body stalls or breaks off | For the reader it is the same as no answer, and the tools only read. |
| Never repeat the stop message | The request has already been ended here. |
| Unseen cases with sources of their own | The instructions were developed while the 16 library sources were in use. New questions about them would only be half new. The search has no bilingual names for the new places, so finding a source in the other language can be harder. |
| A set and version of their own for the unseen cases | Adding them to the 81 cases would have changed the version the baseline belongs to. |
| Ask the baseline's application the unseen cases too | Without a result from before there is nothing to compare with. It costs another 20 questions. |

## 2026-12-27 · Phase 7

| Decision | Reason and trade-off |
| --- | --- |
| Show the workflow with real example comparisons, not with a tour | A first reader learns more from two numbers that disagree than from pointers at buttons. A tour would also cover the interface it explains. |
| Replay stored answers for the demonstration and the main screenshots | Scripted text undersells the product, and a live run costs credit and varies. The answers are real, unchanged and always labeled. They come from an earlier version of the instructions. |
| Keep the replay out of the application | A demonstration mode in the product would be a simulated answer in production. |
| Recommend the solar plant, not the rail stations | The disagreement fits in one sentence, and the draft labels found no error in its stored answers. |
| Ask before an unsaved analysis is lost | It costs the reader minutes and credit. Storing it would blur the line between an analysis and a report. |
| Test accessibility with axe-core directly | It was already installed for the linter. No extra wrapper is needed. |
| Build the container with Node 24 | The guides and the development setup use it. The image still used Node 22. |
| Keep the interface in English | Translating it is a feature of its own. Content, questions, answers and reports work in Arabic. |
