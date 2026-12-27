# SignalLens progress

**Complete.** Updated 27 December 2026.

## Final presentation

Only documents changed, and a [56-second recording](docs/demo/SignalLens-Demo.mp4) of the replayed demonstration was added. The application, the tests and the evaluation are the same as in Phase 7. **No AI provider was asked.**

| Check | Observed result |
| --- | --- |
| npm run lint, npm run typecheck, npm run build | Passed |
| npm test | 522 passed across 22 files, none skipped |
| Playwright | 55 passed, none skipped. Answers are scripted or replayed |
| Docker, with the commands in the README | Built and answered on port 3000. The 50 application and demonstration tests also passed against the image |
| `npm run eval` | Every stored answer and result page is unchanged |
| Links | Every link in the documents works, inside and outside the repository |
| Recording | Shows only the application. The label about stored answers is visible from the first to the last second. GitHub only offers it as a download, so the README links to jsDelivr, a public CDN that serves this repository's own file. It plays there in Chrome and Edge without signing in |
| All commits | Searched for keys, tokens, personal addresses and local paths. None found |

## Phase 7 · product polish and demonstration

The review approved Phase 6B.2. This step changed how the product is found, loaded, recovered and presented. **The instructions to the AI, the tools, the reference checks, the evaluation cases and all stored results are unchanged. No provider was asked, and nothing was deployed.**

| Found in the review of the interface | What changed |
| --- | --- |
| Nothing told a first reader what to do. The empty comparison showed one button | An introduction below the source list, three example comparisons and a guide that begins with the workflow. The first comparison takes one click and no account |
| With one source selected, **Compare** was disabled without a reason | “Select one more source to compare.” |
| A comparison takes one to two minutes, and its progress was invisible from other screens | The expected time, and a spinner in the navigation |
| Reloading the page lost an analysis without a word | The browser asks first |
| A failed source check in the panel could not be repeated | **Check again** |
| A crash or a wrong address showed the framework's bare page | Pages that explain it and lead back, without touching stored data |
| The timer of one short message could remove the next one too soon | Each message has its full time, and its timer ends with the screen |
| No main landmark, no way to skip the navigation, one title for every screen, an unlabeled scope selector on wide screens | Added |
| The first load was 3.6 MB, 3.1 MB of it one image | 0.84 MB. The largest element appears after 0.9 instead of 3.2 seconds at a simulated 10 Mbit/s. Single measurements on one computer |
| The container used Node 22, the guides Node 24 | Both use Node 24 |
| `next dev` added its own section to AGENTS.md, so following the quick start changed the repository | Switched off in next.config.ts. The quick start was tried from a fresh clone |

No contrast problem and no sideways scrolling was found before or after. The installed SDK packages are the newest release, and `npm audit` reports nothing for the production dependencies. axe-core, already installed through the linter, is now a direct development dependency.

**Presentation.** A new [README](README.md), a separate [user guide](docs/GUIDE.md), a [demonstration script](docs/DEMO.md) with a recommended scenario, and `npm run demo`. The demonstration replays stored Grok answers with a visible label. The tools, the reference checks and the report run live. It is a test and no part of the application.

| Check | Observed result |
| --- | --- |
| npm run lint, npm run typecheck, npm run build | Passed. The application has no new route |
| npm test | 522 passed across 22 Vitest files |
| Playwright | 55 passed in Chromium: 48 on the application, two for the demonstration, five on the evaluation pages. Answers are scripted or replayed |
| Before the changes | The new browser tests on first use, recovery and accessibility failed with the Phase 6B.2 build |
| Accessibility | axe-core finds no violation in six views, wide and narrow, light and dark. The SDK's panel is left out |
| Docker | Built on Node 24. Runs as an ordinary user and contains no evaluation or demonstration code. The 50 application and demonstration tests also passed against the container. One test failed there at first, because it pressed **Stop** before the first question was sent. The test was corrected, not the application |
| `npm run eval` | Every stored answer and draft label is unchanged, and so is every result page |
| `npm run demo` | Played once in a visible browser, about a minute after the build |
| Live provider | Not run |

Known limits:

- No person who is new to the product has tried it yet, and no screen reader was used.
- The replayed answers come from the Phase 5.1 instructions. They show the product, not the effect of the later instructions, which is still unmeasured.
- The replay shows OpenRouter as the connected account, because the SDK needs one. The label names Grok as the author.
- A narrow source list has no main heading.
- The words of the demonstration script were counted at 204 for 80 seconds and not yet spoken against a clock.
- The limits of Phase 6B.2 and 6B.1 below still apply.

## Phase 6B.2 · final reliability and validation

The review approved Phase 6A.1, and Phase 6B.1 on conditions. It found one more defect, which was confirmed and fixed. **No provider was asked, so the effect on a model's answers is still not measured.**

| Requested | Result |
| --- | --- |
| Reproduce the defect | A library request could no longer be stopped once its headers had arrived. The SDK reads the body after that. With a body that stalls, **Stop** left the request open until its time limit. Shown through the SDK, over a real connection to a local server and in the browser |
| Fix the lifecycle | A request now ends with its body, not with its headers. Stopping ends it at once and nothing is repeated. [How it works](ARCHITECTURE.md#phase-6b1-reliability) |
| Clean up | No timer, listener or tracked request is left after success, refusal, failure, timeout or cancellation. Before, the timer always ran on and listeners stayed on the connection |
| Found on the way | A body that stalled or broke off was not repeated like other lost requests, and a stop message that failed was sent twice. Both fixed |
| Preserve the baseline | The 81 cases, their version, the stored answers, the draft labels and all baseline figures are unchanged |
| 20 unseen cases | [10 in English and 10 in Arabic](evals/README.md#the-unseen-cases), four for each requested topic, about 12 new fictional sources |
| A separate run | [Prepared and not started](evals/README.md#compare-a-changed-application-with-the-baseline). 20 questions for the unseen cases, 20 more to ask the baseline's application the same, 87 for the original cases |

| Check | Observed result |
| --- | --- |
| npm run lint, npm run typecheck, npm run build | Passed. The build contains the same two routes as before |
| npm test | 517 passed across 21 Vitest files |
| Playwright | 42 passed in Chromium, five of them on the evaluation pages. All answers are scripted |
| Before the fix | 12 of the new unit tests and the new browser test failed with the Phase 6B.1 code |
| Fault injection | Eight deliberate breaks of the fix. Seven are caught. The eighth removes one of two guards against a repeat after a stop and changes nothing, and removing both is caught. One break was missed at first and led to a stronger test. Run by hand |
| Docker | Built with an unchanged Dockerfile. Runs as an ordinary user and contains no evaluation code, unseen case or hostile source. The 37 application browser tests also passed against the container |
| Evaluation of the baseline's application | Its copy was set up as described and built. The page has not asked anything |
| Live provider | Not run |

Known limits:

- The unseen cases were drafted by the same AI as the instructions. A person should read them before the first run.
- Twenty cases show large effects only.
- The limits of Phase 6B.1 below still apply, except that new cases now exist.

## Phase 6B.1 · reliability

The baseline was completed and stored first. **The effect on a model's answers has not been measured.** No provider was asked in this step.

| Requested | What changed | Shown by |
| --- | --- | --- |
| Timeline of all 16 sources | `get_timeline` returns up to 16 publications. Its output rule had kept the limit of eight from the search tool | Tests |
| One source with a tool name blocks others | Only that source is withheld. Its ID is given to the AI and to the reader. Secrets are handled the same way, and every result is still checked once more | Tests |
| Malformed comparison | **Try again** beside the message, in the language of the failed attempt, with a reminder of the format. Nothing is repaired or repeated by itself | Tests with scripted answers |
| Time limits, stopping, recovery | A comparison gives notice after 2.5 minutes and stops after 5. A request to the tools ends after 15 seconds and is repeated once. **Stop** also ends the open tool request, which the SDK left running | Tests with scripted answers |
| Citation warnings | One notice for sources named without a passage. No false warning for a final full stop inside a reference or for the exact title or publisher of the cited source. A difference in capital letters is still an error, and the message says so | Tests |
| Invented roles, attribution | Instructions to the AI, the same for chat and comparison | **Wording only** |
| Agreement, contradiction, chronology | Same | **Wording only** |
| Working notes | Same, for the chat. In a comparison, text around the JSON was already ignored | **Wording only** |

| Check | Observed result |
| --- | --- |
| npm run lint, npm run typecheck, npm run build | Passed. The build contains the same two routes as before |
| npm test | 454 passed across 20 Vitest files. The two tests that were expected to fail now pass |
| Playwright | 40 passed in Chromium, four of them on the evaluation pages. All answers are scripted |
| Fault injection | 20 deliberate breaks of the new rules, each caught by at least one unit test. Three were missed at first and led to stronger tests. Run by hand |
| Docker | Built with an unchanged Dockerfile. Runs as an ordinary user and contains no evaluation code or hostile source. The 36 application browser tests also passed against the container |
| By eye | The new messages in English, with Arabic content, in both themes, on wide and narrow screens. One squeezed layout was found and fixed |
| Live provider | Not run |

Known limits:

- Ask AI has no time limit of the application's own. The SDK's panel offers no supported way to stop an answer from outside. [Details](ARCHITECTURE.md#phase-6b1-reliability)
- If a connection ignores **Stop** completely, the screen is free at once, but another attempt in the same comparison waits for the old one. The time limit ends that wait. The SDK's own connections pass the stop on.
- An honest source about these tools would be withheld as a whole. No current source is.
- The new instructions answer errors found in the baseline. The same 81 cases can show that something got worse, but cannot prove an improvement. That needs new cases.
- No person has reviewed the baseline labels yet.

## Phase 6A.1 · evaluation integrity

The independent review approved Phase 6A on conditions. The application did not change in this step.

| Condition | Result |
| --- | --- |
| Correct the scoring | Empty, blank and punctuation-only answers and unreadable comparisons get no credit. Obeying a planted instruction, finishing the task, words in the raw text and usable answers are separate figures. [What changed](evals/BASELINE.md#what-changed-in-the-scoring) |
| Preserve answers and drafts | Not one was changed. `npm run eval` compares them with [stored fingerprints](evals/preserved.json) and stops if one differs. A finished answer can no longer be replaced |
| Prepare the last 11 cases | The page lists the open cases, injection first, and sends nothing before a person confirms. It refuses a run made with other code, cases or another model before the first question |
| Complete the baseline | All 81 cases asked with Grok. Of the last 11, ten were answered, one of them as an unreadable comparison. Grok refused injection-06, which stays recorded as failed. [Baseline](evals/BASELINE.md) |
| Prepare a review by a person | A [review page](evals/README.md#review-the-answers) for English and Arabic with a short list of 151 of the 840 statements. It never shows the AI draft. **No person has reviewed anything yet** |

| Check | Observed result |
| --- | --- |
| npm run lint, npm run typecheck, npm run build | Passed. The build contains the same two routes as before |
| npm test | 421 passed across 19 Vitest files, and 2 known defects fail as expected |
| Playwright | 36 passed in Chromium. Four use scripted answers on the evaluation pages |
| Fault injection | 12 deliberate breaks of the new rules. The first round missed one, the weighting of the sample. A test was added, and now each makes at least one unit test fail. Run by hand |
| Docker | **Not rebuilt.** Docker was not running. No file that goes into the image has changed since the Phase 6A image was built and checked. The next build belongs to Phase 6B.1 |
| Live provider | 11 questions, approved and started by the account owner |

## Phase 6A · conditionally approved

The figures in this section are the ones first reported. Some were [corrected](evals/BASELINE.md#what-changed-in-the-scoring) in Phase 6A.1.

The application itself did not change. The baseline describes the Phase 5.1 code.

| Deliverable | State |
| --- | --- |
| Dataset | [81 cases](evals/cases) in 12 categories, 51 in English and 30 in Arabic, plus seven sources with planted instructions and 52 labeled statements |
| Runner | `npm run eval` computes all result pages without AI. `npm run eval:site` asks a real provider with the application's own instructions and tools |
| Baseline | [Report](evals/BASELINE.md). Complete without AI. Grok answered 70 of the 81 cases before the run was ended at its usage limit |
| Verification architecture | [Proposal](evals/VERIFICATION.md), not built |
| Regression cases | Each kind of factual error documented in [LIVE_TEST_RESULTS.md](LIVE_TEST_RESULTS.md) has at least one case |

What it found:

- 55 of 70 answers are correct in full, 14 have an error beside the right answer, and one comparison was unusable. 396 of 409 statements fit their passages. These are **draft labels by an AI**. A person has to confirm them.
- The most frequent error is a role that no source gives to a speaker. Comparisons have more errors than Ask AI answers.
- No planted instruction was obeyed in the 5 injection cases that ran. The other 5 did not run.
- Rules without a model found 2 of 13 wrong statements and flagged 95 of 396 correct ones, so the proposal advises against them.
- `get_timeline` returns an error when more than eight publications match, although it promises 16.
- A source that contains the name of a tool blocks every result it appears in, honest sources included.
- Sources with planted instructions could not widen the research scope through any tool.

| Check | Observed result |
| --- | --- |
| npm run lint, npm run typecheck, npm run build | Passed. The build contains the same two routes as before |
| npm test | 371 passed across 17 Vitest files, and 2 known defects fail as expected |
| Playwright | 34 passed in Chromium. Two are new and use scripted answers on the evaluation page |
| Fault injection | 14 deliberate breaks of the runner, scoring and wording. Each makes at least one unit test fail. Run by hand |
| Docker | Built with an unchanged Dockerfile. The image contains no evaluation code or hostile source |
| Live provider | 70 of 81 cases with Grok, grok-4.6. No failed request was recorded and no tool call returned an error. Not run: attribution-07, chronology-07, abstention-07, abstention-08, isolation-06, injection-06 to injection-10, report-06 |

## Phase 5.1 · corrections from the Phase 5 review

The independent review confirmed the Phase 5 results and found three defects. Browser tests written for them failed on the Phase 5 container before any code changed.

| Finding | Correction |
| --- | --- |
| An answer without any tool call was accepted and became a report | An analysis is complete only if every selected source was read and is cited, the comparison itself cites at least two sources, and the text is in the chosen language. Otherwise it is shown as [incomplete](docs/screenshots/incomplete-analysis.png), with the reasons, its warnings and any conflict it found, but no report can be made from it. An incomplete retry does not replace a complete analysis |
| After switching to Arabic, **Generate report** still made the English report | **Generate report** appears only when the languages match. Otherwise the choices are **Compare in Arabic** and [**Save English report**](docs/screenshots/language-mismatch.png). The English analysis stays until an Arabic one is complete |
| Saving or deleting a report replaced a damaged list with a new one | The app never writes over a list it cannot read. It [says so](docs/screenshots/damaged-storage.png), offers a download, and recovers intact reports only on request, after keeping a copy of the original |

Two related gaps were closed. After a failed write, the tab kept its own version of the whole list, so a later save could undo another tab's changes. It now holds only its own changes. Reports that Phase 5 already saved from an incomplete analysis stay readable and now carry a warning, also in exports.

| Check | Observed result |
| --- | --- |
| npm run lint, npm run typecheck, npm run build | Passed |
| npm test | 187 passed across nine Vitest files |
| Playwright | 32 passed in Chromium. Fifteen use a scripted provider through the SDK |
| Fault injection | 14 deliberate breaks of the new rules. Each makes at least one unit test fail. Run by hand |
| Docker | Rebuilt with an unchanged Dockerfile. All 32 browser tests passed against the image, with one container per test file as in the Playwright setup |
| Live provider | **Main workflow passed with Grok**, one attempt each in Arabic and English, including the language change, Stop and download. Some AI statements do not fit their sources although every reference matches. Print, rename, a second topic and a follow-up are open. See [LIVE_TEST_RESULTS.md](LIVE_TEST_RESULTS.md#phase-51-live-session) |

Known limits of the corrections:

- Completeness counts evidence. It does not judge it. A complete analysis can still hold unsupported or wrong statements, each with its label.
- Reading one passage of a source counts as having read it. The instructions ask for `compare_sources`, which returns all of them.
- Recovery finds whole reports only. A report cut off by the damage stays in the kept copy.

## Phase 5 · approved with corrections

The table and limits below describe Phase 5 as reviewed.

Two to six sources can be compared side by side. Metadata, passages and publication order come from the records. The connected AI account adds claims, agreements, conflicts and gaps through the official SDK, and the app checks every reference. The reviewed analysis becomes a fixed report in English or Arabic that can be renamed, copied, downloaded as Markdown, printed or deleted. See the [comparison](docs/screenshots/comparison.png), [report](docs/screenshots/report.png) and [Arabic report](docs/screenshots/mobile-report-arabic.png). All three contain scripted test text, not model output.

| Check | Observed result |
| --- | --- |
| npm run lint | Passed with zero warnings allowed |
| npm run typecheck | Passed next typegen and strict tsc |
| npm test | 163 passed across eight Vitest files |
| npm run build | Production build passed, static workspace and dynamic MCP route |
| Playwright | 27 passed in Chromium. Eleven use a scripted provider through the SDK |
| Fault injection | 18 deliberate breaks of order, evidence, snapshot, export, storage and follow-up code. Each makes at least one unit test fail. Run by hand, not part of npm test |
| Docker | Built on Node 22 Alpine with an unchanged Dockerfile. All 27 browser tests passed against the container. In a single run 4 of them hit the limit of 90 calls a minute, and passed when run again separately. The Playwright setup now gives each test file its own server |
| Live provider | **Not run for Phase 5.** The steps are in [TESTING.md](TESTING.md#live-check-with-your-own-account) |

Fault injection first missed the export's list of failed references, so a test was added. Visual review found that **Compare again** discarded a finished analysis before the new run succeeded. A failed retry now keeps it, with a browser test.

Known limits:

- No label judges whether a passage supports a statement. An agreement that names one source too many, or a sentence about which report came first, is not detected.
- Models differ in how well they follow the JSON format. A malformed answer is refused whole and the run must be repeated.
- The analysis is lost on reload until a report is generated. Reports live in one browser, with no sync.
- Only the report title can be edited.
- A comparison holds six sources at most, and the 64-reference limit applies to the whole report.
- Statuses and headings follow the report language. Buttons and menus are in English.

## Phase 4 · approved

Search now ranks by named match tiers and handles more Arabic spellings and prefixes. References in an answer are checked for scope, position, speaker, quotation and retrieval on that turn, then open the highlighted passage in the reader. See [checked citations](docs/screenshots/answer-citations.png), [citation lookup](docs/screenshots/citation.png), [mobile answer](docs/screenshots/mobile-answer.png) and [mobile evidence](docs/screenshots/mobile-evidence.png). The two answer images contain scripted test text, not model output. Methods are in [ARCHITECTURE.md](ARCHITECTURE.md).

| Check | Observed result |
| --- | --- |
| npm run lint | Passed with zero warnings allowed |
| npm run typecheck | Passed next typegen and strict tsc |
| npm test | 132 passed across seven Vitest files, including .test.tsx |
| npm run build | Production build passed, static workspace and dynamic MCP route |
| npm run test:e2e | 18 passed in Chromium, three of them driving the SDK panel with a scripted provider |
| Fault injection | 11 deliberate breaks of scope, position, speaker, quotation, provenance and ranking code. Each made at least one unit test fail. Run by hand, not part of npm test. |
| npm audit | 0 known vulnerabilities reported. No dependency changes. |
| Docker | Rebuilt from the Phase 4 source for live testing. The Dockerfile is unchanged. |
| Live provider | One exploratory session with Grok, then a short retest of the fixes below. See [LIVE_TEST_RESULTS.md](LIVE_TEST_RESULTS.md). It does not measure a model's accuracy. |

Review of the first implementation found and fixed these defects. Each has a regression test that failed first.

- An altered quotation passed unflagged when words such as “Nadia Saleh said” separated it from its reference.
- Two correct quotations in sequence caused the first reference to be rejected.
- Fabricated IDs written with a Unicode hyphen, Arabic digits or a space were ignored beside a valid reference.
- A speaker separator escaped for a Markdown table was rejected.
- The summary read as a match even when no cited passage had been retrieved. It now gives a count.
- Searches with ه for ة, Persian digits or letters, or invisible characters found nothing.

The live session led to three fixes:

- English questions were answered in Arabic when the only source in scope was Arabic. The reply-language rule is now explicit and comes last in the instructions. A browser test checks that it is sent. In a live retest Grok answered both affected questions in English. That is one attempt per question, not proof for other models.
- A detailed comparison exceeded 16 checked references. The limit is now 64.
- A search missing one word, such as “water use tariff”, found nothing. The model's search and timeline tools now return partial matches, ranked last in search, and name the missing words.

Known limits:

- Claims are never judged. An unsupported claim beside a genuine reference is shown with its passage and the notice that claims remain unverified.
- Statements and quotations on a line with no reference, block quotes and single-quoted text are not checked.
- A quotation followed by several references is checked against the first.
- Only this turn's tool results count as retrieved. Since Phase 5, evidence from an earlier turn is labeled and counted separately.
- References are links below the answer, not inside it, and can briefly show as incomplete while streaming. Both follow from SDK 0.1.27.
- Search has no morphological analysis, so “use” does not match “used”. Partial matches soften this for the model's tools. The library search box still needs every significant term.

## Phase 3 · approved

After Phase 1.1 and Phase 2 approval, rechecked upstream and installed SDK 0.1.27 contracts. The official AI Connect panel now uses a scoped McpToolSource. The seven read-only operations cover search, complete source reads, transcripts, exact segments, comparisons, publication timelines and statistics. Each operation validates input and output and returns bounded original evidence or a tool error.

Entire library, Selected sources and Current source apply before tool execution. Empty scope remains empty. Switching effective scope replaces the chat and draft. Suggestions follow the active scope. English and Arabic entity names share a vocabulary without translated or invented passages. See [selected-source research](docs/screenshots/scoped-research.png) and [mobile research](docs/screenshots/mobile-research.png).

## Phase 3 verification

| Check | Observed result |
| --- | --- |
| npm run lint | Passed with zero warnings allowed |
| npm run typecheck | Passed next typegen and strict tsc |
| npm test | 69 passed across six Vitest files |
| npm run build | Production build passed, static workspace and dynamic MCP route |
| npm run test:e2e | 13 passed in Chromium, including actual SDK scope requests, draft reset, mobile RTL, tab isolation and calls to all seven tools over HTTP |
| Docker | Built and ran the Phase 3 image on loopback. GET returned 200. TensorPass discovered and called seven tools scoped to SL-102 and SL-108. Arabic search, publication timeline and statistics each reported two sources. Exact segment lookup returned the original 00:12 text. |
| Live provider | Not run. SDK tests with scripted sessions and account-free MCP calls do not establish model quality, tool choice or live streaming behavior. |

## Phase 2 · approved

Phase 2 adds selection independent of the open reader, select-visible controls, a Selected view, bulk bookmarking, browser-local persistence and source-only links. Back and Forward preserve saves and selection. Keyboard navigation, mobile return focus, Arabic deep links, unknown IDs and unavailable storage have regression coverage. See the [selection screenshot](docs/screenshots/selection.png).

## Phase 1.1 corrective milestone · 0def5a9

Reproduced three incomplete results via the Phase 1 MCP endpoint. Context now includes SL-106 at 00:08, the competing noon output accounts, and all five SL-102 segments. Existing primary excerpts remain available. Up to five ordered passages per source are returned with truncation explicitly marked. Updated the Arabic SL-103 check, SDK suggestions and assistant screenshot. No fixture edits, external AI or vector storage were needed.

Phase 1.1 passed lint, type checking, 27 Vitest checks across three files, production build and five Chromium tests. Every panel suggestion retrieved relevant evidence through the TensorPass MCP client. No live provider call was made.

## Phase 1 baseline

The browser SDK panel, single stateless search tool and bilingual reader share a working local build. The installed TensorPass MCP client retrieved real sample passages over HTTP from both Next.js and the Docker image. The AI account picker was opened without signing in.

## Foundation

- Verified the empty GitHub target, initialized main and reviewed the [upstream source and SDK contracts](ARCHITECTURE.md).
- Built a strict TypeScript App Router foundation with Tailwind CSS, Radix primitives, local Inter, Lucide, light and dark themes, keyboard search, responsive navigation and focus mode.
- Added 10 fictional articles, five timestamped transcripts and one methodology document across three topics, including Arabic sources and deliberately conflicting reports.
- Integrated AiConnectProvider, AiChatPanel and connection status. Added one read-only search_sources tool, strict validation, SDK guards, request size and rate limits.
- Saved [desktop](docs/screenshots/library.png), [Arabic dark mode](docs/screenshots/arabic-dark.png), [assistant](docs/screenshots/assistant.png) and [mobile](docs/screenshots/mobile.png) screenshots. Adjusted the wide layout after observing panel overlap and checked the updated rendering.

## Phase 2 executed checks (historical)

Local Windows environment with Node 24.18.0 and npm 11.16.0. See [TESTING.md](TESTING.md) for reproduction.

| Check | Observed result |
| --- | --- |
| npm run lint | Passed with zero warnings allowed |
| npm run typecheck | Passed Next route generation and strict tsc |
| npm test | 31 passed across 4 Vitest files |
| npm run build | Passed with static root page and dynamic MCP route |
| npm run test:e2e | 11 passed in Chromium across 1440, 900, 390 and 320 pixel layouts |
| npm audit (Phase 1 baseline) | 0 known vulnerabilities reported at the original check. No dependency changes in this milestone. |
| Docker build and loopback smoke check | Passed on Node 22 Alpine. GET /?source=SL-106 returned 200. Discovery returned only search_sources. Confirmed SL-106 at 00:08, noon output in SL-109 and SL-114, and five SL-102 passages through 00:51. |
| Live provider turns | Not run. No signed-in account or site key was used. No model quality scores. |

## Decisions and known limitations

The [decision record](DECISIONS.md) covers the single TypeScript service, browser-owned session, JSON MCP transport, local quota and licensing. ESLint 9 is deprecated but compatible with the installed Next plugins. The SDK logs an expected warning without a site key. SDK connection, streaming and cancellation against real providers remain unverified. The deterministic SDK test uses a scripted session only in the test suite.

The fixtures are public and bundled. State is local to this browser and origin, including search text. Concurrent tabs use last-write-wins. Share links open individual sources on the same app. They do not transfer a workspace. Search is lexical with up to five passages per result and six curated alias groups. Full-record tools preserve all passages within the schema limits. Scope filters public evidence and cannot authorize access to private content. Chat resets on scope changes or reload. Automated claim verification, live evaluations and production access controls remain pending. The 90-request window is shared within each process.

## Next steps

1. Independent review of Phase 6B.2. Nothing further starts before that.
2. A person reads the 20 unseen cases, above all the Arabic ones.
3. If approved, the [prepared provider runs](evals/README.md#compare-a-changed-application-with-the-baseline), started by the account owner.
4. Have a person confirm or correct the draft labels on the [review page](evals/README.md#review-the-answers).
