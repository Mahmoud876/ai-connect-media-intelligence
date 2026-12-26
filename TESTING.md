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

Playwright starts the production build on 127.0.0.1 port 3210 and reuses a running instance there outside CI. Leave the port free to ensure the fresh build is tested. Set the environment variable `CAPTURE=1` to refresh the five review screenshots in docs/screenshots. Use a clean browser profile and the default keyless environment for these checks.

## What the tests prove

- **Vitest** checks corpus counts, unique IDs, date ordering, strictly increasing timestamps, bilingual search, conflicting passages, empty results, limits and malformed output. It exercises the HTTP route, strict input rejection, output parity, body and origin checks, quota recovery, the official MCP in-memory client and server-side withholding.
- **AI Connect contracts** run the installed runConversation implementation with a scripted ProviderSession confined to tests. The actual McpToolSource discovers and calls the actual handler. The test checks the passage delivered to the session and streamed text callbacks. Cancellation is tested before execution. Guard tests cover an injection question and an external link.
- **Playwright** exercises desktop selection, search, theme, focus, tablet navigation, mobile transcript reading, the SDK panel and account picker. A separate network test in the same suite runs McpToolSource against the production HTTP server.
- **Docker** uses npm ci and a standalone production build. Start the image with the README instructions and use the HTTP check below. Run it with the same port as your container mapping.

## Account-free MCP check

With the application running on port 3000, run this command from the project root in PowerShell or a POSIX shell.

```sh
node --input-type=module -e "import { McpToolSource } from '@tensorpass/aiconnect'; const m = new McpToolSource('http://127.0.0.1:3000/api/mcp', 'manual', { announce: false }); console.log(await m.listTools()); console.log(await m.callTool('search_sources', { query: 'East Market', limit: 2 }));"
```

Expect only `search_sources`. The result should have `synthetic: true`, a total of three and two returned records, SL-101 and SL-102. The second passage starts at 00:12. Try a term absent from the fixtures for an empty result.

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

The contextual tests also send every panel suggestion verbatim through the real MCP client using an in-process HTTP handler. This tests retrieval only. It cannot predict which arguments a live model will choose.

## Workspace regression checks

The pure state tests cover invalid and stale browser data, duplicate IDs, cross-filter selection, shared URLs and separation of navigation from bookmarks. Playwright uses isolated contexts. It verifies persistence through reload, history navigation after saving, clipboard output, unknown IDs, quota failures, keyboard focus, mobile selection and Arabic RTL deep links. The clipboard permission is granted only in the isolated test context.

To repeat the workflow manually, check SL-101, switch to Video transcripts and check all visible results. Expect six selected and five visible. Save the set and open Selected. Remove one check, reload, and verify that five remain selected and six saved. Copy a source link and open it in a new private browser window on the same server. Only that source should carry over.

## Separate manual live check

This optional check uses an account already connected through the SDK and may consume credits. Never share credentials or store them in the project. No live provider was used in any of the reported runs through Phase 2.

1. Open Ask AI. Confirm the provider shown corresponds to the chosen account.
2. Ask “How do reports about East Market differ?” Check for tool activity, streamed text and matching source IDs. Compare the answer with the passages in SL-101, SL-102 and SL-105.
3. Ask “بحسب المصدر SL-103، كم ميغاواط سلّمت محطة شمس الوادي للشبكة عند ظهر الثلاثاء بحسب مدير التشغيل، وكم تبلغ قدرتها المركبة بحسب المطور؟” Check for ٩٠ ميغاواط delivered at noon according to the operations manager and ١٢٠ ميغاواط of installed capacity according to the developer. SL-103 does not provide a meter reading. Ask about a topic outside the samples and check whether the model acknowledges missing evidence.
4. Stop an in-progress response. Verify that a new turn works. Disconnect the account and verify that no answer is simulated.
5. Record SDK and provider model versions, date, inputs, tool calls, supported and unsupported claims, failures and cancellations separately. Do not treat this exploratory checklist as an evaluation dataset or report a score from the automated tests.
