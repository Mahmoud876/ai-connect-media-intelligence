# SignalLens

SignalLens is a bilingual media research workspace built with Next.js and [TensorPass AI Connect](https://github.com/tensorpass/aiconnect). This is the **Phase 2 review build**. It includes a working library reader and one real, read-only MCP search tool. All reporting, organizations, people, transcripts and illustrations are fictional.

![Source library and reader](docs/screenshots/library.png)

[Multi-source selection](docs/screenshots/selection.png) · [Arabic transcript in dark mode](docs/screenshots/arabic-dark.png) · [AI Connect panel](docs/screenshots/assistant.png) · [Mobile reader](docs/screenshots/mobile.png)

## Run locally

Use Node.js 24 LTS and npm. From a fresh checkout, run

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). No database, account or environment file is needed for the library or MCP endpoint. For a production build, run `npm run build` followed by `npm start -- --hostname 127.0.0.1`.

Alternatively, with Docker running, use

```sh
docker build -t signallens:phase1 .
docker run --rm -p 127.0.0.1:3000:3000 signallens:phase1
```

## Try a source check

1. Press `/` and search for **East Market**. Compare SL-101 with SL-105, then read SL-102 at **00:12**. The operator and field reporters disagree over which stations opened.
2. Search for **المياه** or filter by Arabic. Open SL-106 for a second estimate of a reported change in water use.
3. Check two or more rows and open **Selected** to review them. Click **Save** to bookmark the selection. The header checkbox selects or deselects all visible rows. It leaves hidden selections alone. **Clear** removes the full selection and keeps saved items.
4. Open **Ask AI**. When connected, ask “What do sources say about East Market?” Look for the search activity and check any cited IDs in the reader. Chat searches the entire sample library, independent of filters.

## Resume and share

Open a source and choose **Copy source link** in the reader. For example, [open SL-106 locally](http://127.0.0.1:3000/?source=SL-106) with a server on port 3000. Links contain only the source ID. A recipient needs access to the same app and corpus. A loopback URL points to the recipient’s own computer. **Copy reference** still produces plain text.

This browser stores saved IDs, checked IDs, search text, filters, order, open source, reader and navigation preferences locally for this origin. Avoid sensitive search terms on shared machines. There is no cloud or cross-device sync. If storage is blocked, changes remain in memory until reload.

| Key | Action |
| --- | --- |
| `/` | Focus source search outside chat and dialogs |
| `↓` in search | Focus the first result |
| `↑`, `↓`, Home, End | Move among source buttons |
| Enter | Open the focused source |
| X | Toggle the focused source's selection |
| Space | Toggle a focused checkbox |
| Escape | Clear the focused search or leave reader focus and return to the list |

## AI connection

**Connect AI** opens TensorPass's account picker. The browser SDK supports AI Wallet or OpenRouter without a site key. An unconfigured local instance emits an expected SDK warning. There is no simulated answer when disconnected.

To enable site-key features such as TensorPass sign-in and eligible free answers, follow the [site key guide](https://tensorpass.app/docs/quickstart/site-key). Copy `.env.example` to `.env.local` and set only the **public** `NEXT_PUBLIC_TENSORPASS_SITE_KEY`. Restart development or rebuild production. Docker accepts the same public value via `--build-arg NEXT_PUBLIC_TENSORPASS_SITE_KEY` from the build environment. Never use a provider API key here.

A connected question may use the visitor's provider credits. The provider sees the prompt, history and tool results. The SDK manages account state and can restore chat from tab storage. Use public sample material only.

## Review

- [Architecture and SDK research](ARCHITECTURE.md) · [Decisions](DECISIONS.md)
- [Reproducible checks and MCP example](TESTING.md) · [Actual results and limitations](PROGRESS.md)
- [Phase boundaries](ROADMAP.md) · [Contributor instructions](AGENTS.md)

Source references in AI output are requested through instructions. They are not automatically verified or linked yet. This is a local review build with public synthetic data and a single-process rate limit.

## Licensing

Original SignalLens code is released under the [MIT license](LICENSE). See [third-party notices](NOTICE.md) for TensorPass, fonts, icons and design resources.
