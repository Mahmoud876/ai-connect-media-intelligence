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
5. Invalid arguments use the official MCP SDK's tool errors. Lookup failures use SOURCE_UNAVAILABLE, NOT_A_TRANSCRIPT or SEGMENT_UNAVAILABLE. Output failures use INVALID_EVIDENCE, RESULT_TOO_LARGE or RESULT_WITHHELD. Unexpected execution errors return TOOL_FAILURE without details. Empty searches and timelines return empty arrays.

## Evidence and bilingual retrieval

The reader and search tool share the same matcher. `src/lib/entities.ts` groups English and Arabic place and project names without IDs, expected counts or answers. Unicode normalization, vocalization removal, whitespace normalization and attached Arabic conjunctions are handled on search keys only. Both literal and alias matches are considered. A multiword fallback requires every significant token across the source fields. No machine translation, vector search or claim extraction is involved.

`src/lib/evidence.ts` constructs references from original records. Full sources preserve every paragraph (up to 12) or speaker turn (up to 20). Segment lookup requires an exact timestamp. Comparison returns two to six complete records plus deterministic topic overlap and languages. Timeline orders up to 16 publications by date and ID with bounded excerpts. It does not date the reported events. Statistics counts the scoped records and includes each contributing reference, bounded to 64 records. No tool generates narrative conclusions. The model is instructed to treat source content as data, use returned evidence, distinguish conflicts and acknowledge missing information.

## Bounded search context

Each result keeps the original excerpt and optional timestamp for existing clients. Read the ordered passages array for evidence. Direct matches take priority, then nearest neighbors, preferring the following passage on ties. Metadata-only hits start at the beginning. Each source returns at most five unique positions with original text and either an exact timestamp and speaker or a one-based paragraph number. The truncated flag means some passages were omitted. Narrow the query before drawing conclusions. Up to eight sources, five passages each and 1,000 characters per passage are allowed. The output check also verifies that the primary excerpt appears in the returned context and that passage types match the medium.

## Trust and limitations

The source library is public by design. The route has no mutation, arbitrary URL fetch, SQL or file path input. Do not add private material without redesigning distribution, authentication, authorization and storage. The rate limiter is process-local and shared by all clients. Production needs a trusted ingress, shared enforcement and explicit host configuration.

Questions pass through the SDK guard with a 1,600-character cap. Attachments and tool images are disabled. The prompt requires attribution to returned evidence, explicitly treats content as untrusted and asks for gaps and disagreements. Denied text is screened server-side. These measures cannot prove that a model follows instructions or that a citation supports a claim. Evidence validation belongs to a later phase.
