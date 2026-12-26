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

## Boundaries

```text
src/lib/sources.json → collectionSchema → server page → Workspace + Reader
                               ↓
                       stateless MCP route ← browser McpToolSource
                               ↑                       ↕
                     search_sources             AiChatPanel + guards
                                                       ↕
                                           visitor's account / provider
```

The server page passes the validated public collection to the browser. A shared lexical matcher handles case, Unicode normalization and Arabic vocalization in both environments. The reader displays original strings with React text rendering, language metadata and directionality. The workspace stores local preferences separately from SDK-managed chat and sign-in state.

## Phase 2 navigation and storage

- `src/lib/workspace.ts` holds the schema and pure filtering, link and selection helpers. `active` is a single reader target. `selected` is a working set independent of `saved`. Selecting visible rows preserves hidden checks. Bulk save is a set union. Clearing a selection never removes bookmarks.
- `useWorkspace` hydrates after server rendering and gates writes until restoration. The versioned localStorage entry `signallens.workspace.v1` includes filter text, so treat it as local browsing data. Schema recovery handles corrupt preferences. Restored IDs are deduplicated and checked against the corpus. Storage failures keep the React state usable with a notice. Concurrent tabs use last-write-wins.
- Direct links use `?source=SL-106`. The target wins over conflicting local filters. Unknown IDs show a notice and are removed from the URL. Explicit opens push a history entry. Other navigation updates the current entry. Back and Forward restore navigation without rolling back saved or checked IDs. Copying a link strips unrelated parameters and fragments.
- Keyboard navigation uses native buttons and checkboxes. In narrow views opening a source moves focus to the reader and the back control restores list focus. The SDK remains mounted across view changes and searches the entire library. No new tool, account or server-side store is involved.

The interactive boundary is in `src/components`. Inter is served locally. Tailwind utilities handle alignment and sizing, while CSS variables define surfaces, text, controls and TensorPass theme tokens. Local UI wrappers compose Radix dialogs, menus and tooltips. The screenshot set covers responsive changes to the navigation and reader.

## MCP request path

1. Accept a POST to `/api/mcp`. If sent, Origin must match the request scheme and host. This is a browser safeguard, not authentication. Public clients without Origin can call the endpoint.
2. Apply 90 requests per 60-second fixed window across this server process. Ignore forwarded addresses. The official MCP SDK 1.32.3 Web Standard transport enforces a 16 KiB body cap.
3. Create a server and transport per request. No session ID is issued. Short reads use JSON responses and the server closes after handling each request. GET and DELETE return 405. Provider response streaming is independent of this transport choice.
4. Validate the tool arguments with a strict Zod schema. Search title, publisher, ID, topic and article or transcript text. Prefer normalized substring hits. Otherwise require all significant words (at least two) across fields, ignoring common question words and grouping output, export, exported and delivered. No ranking or external service is involved. Results follow the fixture's descending date order. A test guards the ordering.
5. Validate the output and apply TensorPass checkToolResult before emitting either representation. Return equivalent JSON text and structuredContent. The SDK validates against the advertised schema. Empty results carry an empty array. Invalid input and withheld results are tool errors.

## Bounded context

Each result keeps the original excerpt and optional timestamp for existing clients. Read the ordered passages array for evidence. Direct matches take priority, then nearest neighbors, preferring the following passage on ties. Metadata-only hits start at the beginning. Each source returns at most five unique positions with original text and either an exact timestamp and speaker or a one-based paragraph number. The truncated flag means some passages were omitted. Narrow the query before drawing conclusions. Up to eight sources, five passages each and 1,000 characters per passage are allowed. The output check also verifies that the primary excerpt appears in the returned context and that passage types match the medium.

## Trust and limitations

The source library is public by design. The route has no mutation, arbitrary URL fetch, SQL or file path input. Do not add private material without redesigning distribution, authentication, authorization and storage. The rate limiter is process-local and shared by all clients. Production needs a trusted ingress, shared enforcement and explicit host configuration.

Questions pass through the SDK guard with a 1,600-character cap. Attachments and tool images are disabled. The prompt requires attribution to returned evidence, explicitly treats content as untrusted and asks for gaps and disagreements. Denied text is screened server-side. These measures cannot prove that a model follows instructions or that a citation supports a claim. Evidence validation belongs to a later phase.
