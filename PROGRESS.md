# SignalLens progress

**Phase 5 complete, awaiting independent review.** Updated 26 December 2026. Phase 6 has not started.

## Phase 5 · comparison and reports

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

Reviewers can follow the account-free steps and the live check in [TESTING.md](TESTING.md#phase-5-comparison-and-report-checks). Stop for independent review. [Phase 6](ROADMAP.md) remains pending approval.
