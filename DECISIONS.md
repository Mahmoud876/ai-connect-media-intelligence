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
