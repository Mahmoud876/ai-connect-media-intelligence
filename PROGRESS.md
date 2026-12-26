# SignalLens progress

**Phase 2 complete, awaiting independent review.** Updated 26 December 2026. Phase 3 has not started.

## Latest completed milestone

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

## Phase 2 executed checks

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

The fixtures are public and bundled. State is local to this browser and origin, including search text. Concurrent tabs use last-write-wins. Share links open individual sources on the same app. They do not transfer a workspace. Search is lexical with up to five passages per result. The assistant still searches the full library. No media playback, ingestion, verified clickable citations, reports, comparisons, live evaluations or production access controls are implemented. The 90-request window is shared within each process.

## Next steps

Reviewers can use the account-free MCP check, inspect the sample discrepancies and optionally run the separate live checklist. Stop for independent review. [Phase 3](ROADMAP.md) remains pending approval.
