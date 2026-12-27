# SignalLens

SignalLens is a bilingual media research workspace built with Next.js and [TensorPass AI Connect](https://github.com/tensorpass/aiconnect). This is the **Phase 6B.2 build**, ready for independent review. It includes an Arabic and English reader, seven read-only MCP tools behind the official TensorPass panel, checked citations that open the original passage, side-by-side source comparison and exportable intelligence reports in both languages. All reporting, organizations, people, transcripts and illustrations are fictional.

![Source library and reader](docs/screenshots/library.png)

[Source comparison](docs/screenshots/comparison.png) · [Report](docs/screenshots/report.png) · [Arabic report on mobile](docs/screenshots/mobile-report-arabic.png) · [Comparison on mobile](docs/screenshots/mobile-comparison.png) · [Incomplete analysis](docs/screenshots/incomplete-analysis.png) · [Language change](docs/screenshots/language-mismatch.png) · [Trying again](docs/screenshots/comparison-retry.png) · [Sources named without a passage](docs/screenshots/named-sources.png) · [Damaged storage](docs/screenshots/damaged-storage.png) · [Checked citations in an answer](docs/screenshots/answer-citations.png) · [Citation lookup](docs/screenshots/citation.png) · [Mobile answer](docs/screenshots/mobile-answer.png) · [Mobile evidence](docs/screenshots/mobile-evidence.png) · [Scoped research](docs/screenshots/scoped-research.png) · [Mobile research](docs/screenshots/mobile-research.png) · [Multi-source selection](docs/screenshots/selection.png) · [Arabic transcript in dark mode](docs/screenshots/arabic-dark.png) · [AI Connect panel](docs/screenshots/assistant.png) · [Mobile reader](docs/screenshots/mobile.png)

## Run locally

Use Node.js 24 LTS and npm. From a fresh checkout, run

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). No database, account or environment file is needed for the library or MCP endpoint. For a production build, run `npm run build` followed by `npm start -- --hostname 127.0.0.1`.

Alternatively, with Docker running, use

```sh
docker build -t signallens:phase6b.1 .
docker run --rm -p 127.0.0.1:3000:3000 signallens:phase6b.1
```

## Try a source check

1. Press `/` and search for **East Market**. Compare SL-101 with SL-105, then read SL-102 at **00:12**. The operator and field reporters disagree over which stations opened.
2. Search for **المياه** or filter by Arabic. Open SL-106 for a second estimate of a reported change in water use.
3. Check two or more rows and open **Selected** to review them. Click **Save** to bookmark the selection. The header checkbox selects or deselects all visible rows. It leaves hidden selections alone. **Clear** removes the full selection and keeps saved items.
4. Open **Ask AI**. When connected, ask “What do sources say about East Market?” Look for the search activity and check any cited IDs in the reader. Search for **سوق الشرق** to check the same reporting from Arabic and English outlets.

The answer, comparison and report screenshots show **scripted test text**, not model output. Playwright supplies it through the real SDK to exercise rendering and navigation.

## Compare sources and write a report

1. **Select** two to six sources with the checkboxes, for example SL-102, SL-105 and SL-108.
2. **Compare.** Dates, publishers, types and original passages appear side by side, oldest first. This needs no AI account.
3. Choose English or Arabic, then **Compare with AI**. Your connected account adds each source's key claims, agreements, conflicts and gaps.
4. **Review the evidence.** Select a reference to open the original passage, then return with the button above the reader.
5. **Generate report.** This adds the summary, findings, publication timeline, evidence list and source appendix. It uses the analysis you just reviewed, so there is no second AI request. After you switch the language, compare again for a report in the new one, or choose **Save English report** (or Arabic) to keep the earlier analysis.
6. Rename the report, then **Copy** or **Download** it as Markdown, or **Print** it. The browser's print dialog can save a PDF.

A report is a fixed copy. Changing your selection never alters it. Reports stay in this browser until you delete them or clear its data. If the stored list is ever damaged, the app leaves it untouched. The Reports page then offers **Download damaged data** and **Recover reports**, which keeps a copy of the original.

| Label | Meaning |
| --- | --- |
| References matched | Every cited passage exists and was retrieved for this report |
| Check references | A reference failed, was not retrieved or was not checked, quoted words are missing, or the cited sources do not fit the statement. The details follow the label |
| No supporting passage | The AI gave no valid reference |
| AI observation, no passage cited | A gap in the coverage, which no single passage can show |

**None of these labels means that a statement is true.** Read the passages before you rely on a report. If the AI's answer is stopped, cut off or malformed, or takes longer than five minutes, nothing is kept. **Try again** asks once more on your account. Nothing is repeated without you. If it is **incomplete**, you can read it and see why, but no report can be made from it. An answer is incomplete when a selected source was not read or is not cited, when claims, agreements and conflicts cite fewer than two sources, or when the text is not in the chosen language.

## Check a citation

The assistant is asked to cite passages as `[SL-101 §2]` for text or `[SL-102 00:12 | Nadia Saleh]` for video, optionally with `| "verbatim text"` before the closing bracket. Below each answer, SignalLens lists every reference it finds, with the original passage. Select one to open and highlight that passage in the reader. On narrow screens the panel closes first. Reopen **Ask AI** to return to the same chat and draft.

| Label | Meaning |
| --- | --- |
| N of M references match… | The passage exists in scope, a tool returned it on this turn and no nearby quotation conflicts with it |
| Quote matched | Quoted words appear exactly in the passage |
| Nearby quotation not found in this passage | Words quoted on the same line are not in the cited passage. They may be altered, or quote something else |
| Retrieved earlier in this chat, not for this answer | A tool returned the passage for an earlier question. It is counted separately |
| Found by a partial match that lacks… | Only searches missing these words returned the passage |
| No matching tool evidence on this turn or earlier in this chat | The passage is real, but no tool returned it in this chat |
| Named without a passage, so nothing was checked | The answer mentions these sources but gives no paragraph or time |
| The content guard kept these sources from the AI | Their text holds an internal tool name or a secret. You can still read them in the library |
| Invalid reference | Unknown or out-of-scope source, wrong paragraph, time or speaker, altered quotation or unreadable format |

**A matching reference does not prove the claim beside it.** The check locates evidence. It does not judge whether the evidence supports the sentence. Use **Check a citation** in the panel to test a reference by hand without an AI account.

## Choose a research scope

Use the selector beside **Ask AI** or inside the panel on any screen. Opening the panel checks the available records through TensorPass's MCP client without sending a provider question.

| Scope | What the tools can retrieve | Try it |
| --- | --- | --- |
| Entire library | All 16 public fixtures, independent of the list filters | Compare coverage of East Market. |
| Selected sources | Only checked IDs, including checked rows hidden by filters | Check SL-105 and SL-108, then compare the reports about station access. |
| Current source | Only the source displayed in the reader | Open SL-106 and ask for the measured result at 00:08. |

The scope defaults to the entire library on a new page. Switching modes or changing the IDs in the active scope starts a fresh conversation, including the draft. Closing and reopening the panel in the same scope retains the conversation. Empty selections and empty readers expose zero sources. The scope is a research boundary on public fixtures, not an access control system.

### MCP catalog

| Tool | Arguments | Evidence |
| --- | --- | --- |
| `search_sources` | query, optional language and limit | Matching passages with original references |
| `get_source` | sourceId | Complete source with paragraphs or transcript turns |
| `get_transcript` | sourceId | All speaker turns and timestamps for one video |
| `get_transcript_segment` | sourceId, timestamp, optional context | Exact MM:SS start with up to two neighbors on each side |
| `compare_sources` | sourceIds, two to six distinct IDs | Parallel evidence, languages, topic overlap and publication order |
| `get_timeline` | Optional query, language and limit | Earliest publications first, up to 16 |
| `get_statistics` | Empty object | Counts by format, topic and language with contributing records |

The server calculates counts and publication order and returns original text. The model interprets claims, differences and uncertainties. Check all interpretations against the cited records.

## Resume and share

Open a source and choose **Copy source link** in the reader. For example, [open SL-106 locally](http://127.0.0.1:3000/?source=SL-106) with a server on port 3000. Links contain only the source ID. A recipient needs access to the same app and corpus. A loopback URL points to the recipient’s own computer. **Copy reference** produces plain text, or the passage citation while a cited passage is highlighted.

This browser stores reports, saved IDs, checked IDs, compared IDs, search text, filters, order, open source, reader and navigation preferences locally for this origin. Avoid sensitive search terms on shared machines. There is no cloud or cross-device sync. If storage is blocked, changes remain in memory until reload.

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

A connected question may use the visitor's provider credits. The provider sees the prompt, history and tool results. The SDK manages account state and can keep chat data in tab storage. The app isolates fresh research sessions from earlier conversations. Use public sample material only.

## Review

- [Architecture and SDK research](ARCHITECTURE.md) · [Decisions](DECISIONS.md)
- [Reproducible checks and MCP example](TESTING.md) · [Actual results and limitations](PROGRESS.md)
- [Evaluation cases and runner](evals/README.md) · [Baseline](evals/BASELINE.md) · [Proposed claim verification](evals/VERIFICATION.md)
- [Phase boundaries](ROADMAP.md) · [Contributor instructions](AGENTS.md)

References in AI output are requested through instructions and checked against the original passages. Claims are not verified. This is a local review build with public synthetic data and a single-process rate limit.

## Licensing

Original SignalLens code is released under the [MIT license](LICENSE). See [third-party notices](NOTICE.md) for TensorPass, fonts, icons and design resources.
