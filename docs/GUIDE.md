# User guide

How to use each part of SignalLens. For setup, see the [README](../README.md#quick-start). All reporting, organizations, people, transcripts and illustrations are fictional.

## Compare sources and write a report

1. **Select** two to six sources with the checkboxes, for example SL-103, SL-109 and SL-114. Or choose **Try an example** in the library, or one of the three examples under **Compare**.
2. **Compare.** Dates, publishers, types and original passages appear side by side, oldest first. This needs no AI account.
3. Choose English or Arabic, then **Compare with AI**. Your connected account adds each source's key claims, agreements, conflicts and gaps. This usually takes one to two minutes. You can keep reading in the library, and a spinner beside **Compare** shows that the AI is still working. The analysis lives in this tab, so the browser asks before you leave the page.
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

## Screenshots

These show **scripted test text**, not model output. They are made by the browser tests. The ones that start with `demo-` replay stored answers of a real model and are labeled in the picture.

| Area | Screenshots |
| --- | --- |
| Library | [Library and reader](screenshots/library.png) · [Selection](screenshots/selection.png) · [Examples](screenshots/examples.png) · [Arabic transcript, dark](screenshots/arabic-dark.png) · [Mobile reader](screenshots/mobile.png) |
| Ask AI | [Panel](screenshots/assistant.png) · [Checked citations](screenshots/answer-citations.png) · [Citation lookup](screenshots/citation.png) · [Sources named without a passage](screenshots/named-sources.png) · [Scoped research](screenshots/scoped-research.png) · [Mobile answer](screenshots/mobile-answer.png) · [Mobile evidence](screenshots/mobile-evidence.png) · [Mobile research](screenshots/mobile-research.png) |
| Comparison | [Comparison](screenshots/comparison.png) · [Mobile](screenshots/mobile-comparison.png) · [Incomplete analysis](screenshots/incomplete-analysis.png) · [Language change](screenshots/language-mismatch.png) · [Trying again](screenshots/comparison-retry.png) |
| Reports | [Report](screenshots/report.png) · [Arabic, mobile](screenshots/mobile-report-arabic.png) · [Damaged storage](screenshots/damaged-storage.png) |
| Demonstration | [Arabic question](screenshots/demo-arabic-question.png) · [Comparison](screenshots/demo-comparison.png) · [Conflict](screenshots/demo-conflict.png) · [Citation](screenshots/demo-citation.png) · [Report](screenshots/demo-report.png) · [Arabic report](screenshots/demo-arabic-report.png) |
