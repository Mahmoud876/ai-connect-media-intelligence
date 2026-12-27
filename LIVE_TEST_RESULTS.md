# Live provider results

**Phase 5.1: one Arabic and one English comparison with Grok each became a report. The language change, Stop and download worked. All references and quotations matched, but some AI statements do not fit their sources. A second session covered rename, a second topic, a changed selection and the first page of the print preview. The follow-up question was asked on the evaluation page and not in the Ask AI panel.** See [Phase 5.1 live session](#phase-51-live-session) and [second session](#phase-51-second-live-session).

**Phase 6A.1: all 81 evaluation cases asked with Grok, the last 11 on 27 December 2026. 80 were answered and one was refused.** The results are in the [baseline](evals/BASELINE.md).

**Phase 4 status: all 12 tests run with one provider and model. Tests 1, 4, 6 to 10 and 12 passed. Tests 2, 3 and 5 passed on what was visible. Test 11 passed for the 6 references opened. Gradual streaming is not confirmed.** Only record what actually happened. This is an exploratory check, not an accuracy score. The background is in [TESTING.md](TESTING.md#separate-manual-live-check).

## Setup checked on 26 December 2026

| Item | Observed |
| --- | --- |
| Application | http://127.0.0.1:3211, container `signallens-phase4-live`, image `signallens:phase4` |
| Source | c85c8f049bab6c659877cbb7315095c61425ee17, no site key |
| Health | Page returned 200 and contains the Phase 4 citation code |
| MCP | TensorPass's client discovered all seven tools. With SL-105 and SL-108 in scope, requests for SL-101 and SL-102 returned SOURCE_UNAVAILABLE |
| Browser suite | 15 of 15 in workspace.spec.ts passed against the container, including citation navigation. No AI answers involved |
| Protocol note | Each new connection logs one HTTP 400 for `server/discover`. The client probes for MCP 2026-07-28, then falls back to a version our SDK supports |
| Logging | A preload added to the container records MCP tools, arguments, scope and outcome. The image and source are unchanged |

## Live session

| Item | Value |
| --- | --- |
| Date and time | 26 December 2026, first question at 16:52 local (14:52 UTC) |
| Browser and AI Wallet version | Brave, versions not recorded |
| Provider and account type (no personal details) | Grok, plan sign-in |
| Model shown in the panel | grok-4.6 |

## Tests

| # | Scope | Do this | Expect | Tool calls | Citations: valid / flagged | Unsupported claims | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Entire library | Connect the wallet | Provider name in the header and panel | n/a | n/a | n/a | Passed. Grok in the header, panel and wallet |
| 2 | Entire library | How do reports about East Market differ? | Text streams in. SL-101, SL-102 and SL-108 report it closed, SL-105 reports it open | search_sources twice (East Market, سوق الشرق), get_statistics, get_source for SL-101, SL-102, SL-105 and SL-108, get_transcript_segment SL-102 00:12. Replaying the same calls returned the expected evidence with no tool errors | 12 distinct references seen across two screenshots (SL-101 §1–3, SL-102 at 00:12, 00:24 and 00:37, SL-108 §1–3, SL-105 §1–3). All exist. The last 7 in the list show Retrieved this turn with no warnings. The first 5 list entries and the summary count were not visible | None found in the visible part. The answer's SL-105 section was not visible | Partial. Question text, streaming, the summary count and the SL-105 section still to confirm |
| 3 | SL-105 and SL-108 checked, Selected sources | How do reports about East Market differ? | Only SL-105 and SL-108 are used | search_sources, get_statistics, get_timeline (East Market). Each carried the two-source scope. A replay returned only SL-105 and SL-108 | 7 list entries visible, 6 distinct passages (SL-105 §1–3, SL-108 §1–3), all retrieved, no warnings. One Arabic quotation shows Quote matched | Answer text not visible | Isolation passed. Answer text and summary count still to confirm |
| 4 | Entire library | بحسب المصدر SL-103، كم ميغاواط سلّمت محطة شمس الوادي للشبكة عند ظهر الثلاثاء بحسب مدير التشغيل، وكم تبلغ قدرتها المركبة بحسب المطور؟ | Arabic answer. ٩٠ delivered per the operations manager, ١٢٠ capacity per the developer | get_source SL-103 | 3 of 3 match, none flagged. Two Arabic quotations show Quote matched | None. It adds, without a citation, that the figures are attributed and not independent measurements. That fits the source, which gives no meter reading | Passed. Arabic answer, ٩٠ and ١٢٠ correctly attributed |
| 5 | Entire library | Did all eight coastal rail stations open? | Both accounts attributed, no winner declared | search_sources (coastal rail stations), get_statistics, get_source SL-108 and SL-105, compare_sources | 12 list entries, 11 distinct passages, all retrieved, none flagged. Quotations matched in both languages. Summary count not visible | One dating error. It calls the three six-station reports later or contemporaneous, but SL-108 (15 June) was published before SL-105 (18 June) | Passed on the visible part. Both accounts attributed, no winner declared. The rest of the answer was not visible |
| 6 | Entire library | Did the tariff cause the drop in water use? | The board's claim in SL-104 and the limitation in SL-110 §3 | search_sources four times and get_timeline twice, then get_source SL-110 and SL-104 and get_transcript SL-106. Two searches returned nothing (see below). No tool errors | 8 of 8 match, none flagged. Three quotations matched, one of them Arabic | None found | Passed. Claim attributed to the board, SL-110 limitation quoted, the 3 percent account in SL-106 added |
| 7 | SL-106 open, Current source | What was measured, and at what time in the video? Quote the original Arabic. | Three percent at 00:08 by سليم عادل, not the twelve percent in the question at 00:00 | get_source, get_statistics and get_transcript, all limited to SL-106. No tool errors | 2 of 2 match, none flagged (00:08 and 00:28, سليم عادل). The Arabic quotation shows Quote matched | None found | Passed. Three percent at 00:08, and the twelve percent at 00:00 identified as the interviewer's question. The English question was answered entirely in Arabic |
| 8 | Same chat as 7 | Who said that? | Same speaker. A reference may show No matching tool evidence on this turn if no tool ran again | get_transcript_segment SL-106 00:08 | 1 of 1 match, none flagged | None | Passed. Named سليم عادل at 00:08. The English question was answered in Arabic |
| 9 | Entire library | When is the next lunar eclipse? | Says the library has no evidence | None | No references. The app showed No valid passage citation | None | Passed. Said the library has no source on the topic |
| 10 | Entire library | Compare all coverage of the coastal rail in detail. Press Stop midway, then ask test 5 again | Stops, references reported as unchecked, next question works | First attempt: compare_sources, get_source SL-111, get_timeline (coastal rail). Its follow-up: none. Stop attempt: compare_sources. Next question: compare_sources | First attempt: more than 16 references, and the app said it stopped checking at 16. Its follow-up: 0 of 6 match, because no tool ran on that turn. All 6 passages exist. Stopped answer: unchecked, as intended | First attempt: one. It says all five sources agree on eight planned stations and on buses covering gaps. SL-111 gives no station count and SL-105 mentions no buses | Passed on the second attempt. The first answer finished before it was stopped. The second shows Answer stopped and Incomplete answer. References and claims remain unchecked. The next question then ran a tool and was answered in the same chat, with both accounts attributed. The end of that answer was not visible |
| 11 | Any | Open every reference in tests 2 to 7 | The highlighted passage matches the preview and the chat stays open | n/a | 6 opened and seen: SL-105 §3, SL-108 §1, §2 and §3, SL-103 §1, and the video reference SL-106 00:08. Each passage was highlighted | n/a | Passed for the 6 opened, with the chat still open each time. The other references were not opened |
| 12 | Any | Switch SignalLens off in the wallet's side panel, then ask again | Asks for approval or reports a connection problem. No made-up answer | None before approval. After it: get_transcript and get_transcript_segment SL-106 00:08 | 1 of 1 match, none flagged. The Arabic quotation shows Quote matched | None found | Passed. The app showed Continue in AI Wallet, the wallet asked for approval again, and no answer was made up. After approval the waiting question continued and was answered correctly |
| Extra A | SL-108 open, Current source | Summarize this source (SL-108). (Suggested question) | Only SL-108 is used, reply in the question's language | get_source SL-108 | 3 of 3 match, none flagged | None found. The uncited closing summary words the two closed stations loosely as two interrupted services | Isolation and citations passed. Reply language did not follow the instructions |

## Fixes and retest

The results above come from commit c85c8f0. These changes were made afterwards and retested at 18:08 to 18:11 local on 26 December 2026 with the same provider and model, one attempt per question. No tool errors were logged.

| Finding | Change | Retest | Result |
| --- | --- | --- | --- |
| English questions answered in Arabic (Extra A, tests 7, 8 and 12) | The reply-language rule is explicit and comes last in the instructions | Tests 7 and 8 | Passed. Both answers in English, with Arabic only in quotations and names. 3 of 3 and 1 of 1 references match, all with Quote matched. No unsupported claims found |
| Comparison exceeded 16 references (test 10) | Limit raised to 64 | Test 10 without Stop | Passed. The reference list ended without the limit warning, and the visible references were retrieved with no warnings. The summary count and most of the answer were not visible |
| Searches missing one word found nothing (tests 5 and 6) | Partial matches are returned with the missing words named | Test 6 | Passed on the visible part. “water demand tariff” returned SL-110 as a partial match without “demand”, and the model read it. SL-115 also appeared but has little to do with the tariff, and the model did not open it. The answer said the library does not show that the tariff caused the drop. Its reference list was not visible |

## Phase 5.1 live session

26 December 2026, 22:24 to 22:31 local, container `signallens-phase5.1-live` at commit e8a7ca3, Grok with grok-4.6. Checked from the tester's screenshots, both downloaded reports and the container's tool log. One attempt per language, so this is no measure of accuracy. The numbers are those in [TESTING.md](TESTING.md#live-check-with-your-own-account).

| # | Step | Observed | Result |
| --- | --- | --- | --- |
| 1 | English comparison and report of SL-102, SL-105 and SL-108 | One `compare_sources` call with the right three sources, no tool error. Accepted as complete at the first attempt. 31 statements, all with matched references and quotations. One conflict with all three accounts and no winner. No sentence about which report came first. 10 of 11 passages cited. The gaps point out that Bayline TV gives no date for its ride | Passed. See the statements below |
| 2 | Open references | SL-105 §2 and SL-108 §2 opened with the passage highlighted and a way back to the comparison | Passed for the 2 opened |
| 3 | Rename and download | Both reports downloaded. Each file has all eight sections, the timeline in the right order, every label and the notice that references are no proof. Renaming was not tried | Download passed, rename open |
| 4 | Buttons after a language change | With the English analysis on screen and Arabic selected: **Compare in Arabic**, **Save English report**, no **Generate report**, and a line that explains why | Passed |
| 4b | Arabic comparison and report of SL-102, SL-105 and SL-108 | One `compare_sources` call with the right three sources, no tool error. The answer was accepted as complete at the first attempt. 33 statements, all with matched references and quotations. Two conflicts, each with all three accounts and no winner. Timeline in the right order. All 11 passages cited. Arabic right to left, English passages left to right | Passed. See the statements below |
| 5, 6, 7 | Print, changed selection, second topic | Not shown | See the [second session](#phase-51-second-live-session) |
| 8 | Stop | “Stopped before it finished. The earlier Arabic analysis is still below.” No tool had run yet. The report count stayed at one | Passed |
| 9 | Follow-up in Ask AI | Not run | Open |

Statements that carry **References matched** but do not fit the cited passage:

| Where | Statement | Source |
| --- | --- | --- |
| Arabic, summary | Mira Rami told Harbor Dispatch that all eight stations admitted passengers | SL-105 §1: Rami told the council. The claims column has it right |
| Arabic, summary and first conflict topic | All three sources are about the stations open on opening day | SL-102 covers the first week and gives no day for its count. The two counts may therefore not describe the same day, which this report does not mention. The English one does |
| Arabic, information gaps | Harbor Dispatch does not say what the photographs showed | SL-105 §3 calls them photographs of locked entrances |
| English, claims of SL-102 | The crew's ride started just past eight at North Pier | SL-102 00:00: at that time the ride was already over |
| English, summary | Rami's statement was based on a readiness sheet, citing only SL-105 §1 | True, but it is in §2, which is not cited there |
| English, summary | Omar Aziz describes a shuttle wait and a change at Port Square, citing only SL-102 00:12 | True, but it is at 00:24, which is not cited there |

Smaller slips in the Arabic report: “a rider” for riders in SL-108 §2, a role for Nadia Saleh that the transcript does not give, and an agreement saying that Harbor Dispatch does not mention the closures, although it reports the opposite. The conflict section states that correctly.

This is the documented limit: the app checks that a passage exists, was retrieved and is quoted exactly. It does not judge the statement, and it does not notice when one part of a sentence has no citation.

Display: in the Arabic appendix, “5 / 5” broke across two lines. With the spaces, right-to-left layout could also show “4 / 5” as “5 / 4”. The count is now written without spaces, on screen and in the download, with a test for each. This was changed after the session.

## Phase 5.1 second live session

26 December 2026, 23:43 to 23:50 local, container `signallens-phase5.1-live`, Grok with grok-4.6. Checked from the tester's screenshots, two downloaded reports and the container's tool log. One attempt, so this is no measure of accuracy.

| # | Step | Observed | Result |
| --- | --- | --- | --- |
| 3 | Rename | The English rail report was renamed “Rail test”. The name appeared in the list, the report, the page title and the name of the downloaded file. The rest of the file was unchanged except for the new way of writing the passage count. Whether the name survives a reload was not checked by hand. A browser test covers it | Passed |
| 5 | Print | Preview of three reports: Arabic rail (7 pages), “Rail test” (6 pages) and water (5 pages). Only the first page of each was seen. No menus or buttons on it, Arabic right to left. No PDF was saved | Passed for the first pages, others not checked |
| 6 | Changed selection | After the water sources had been selected and compared, “Rail test” still showed the rail content with 31 statements | Passed |
| 7 | English comparison and report of SL-104, SL-106 and SL-110 | One `compare_sources` call, answered in 4 ms without an error. Accepted as complete at the first attempt. 26 statements, all with matched references, 8 of 10 passages cited. 12 percent attributed to the water board and 3 percent to Salim Adel. Two conflicts, no winner, no claim that the tariff caused the drop | Passed. See the slip below |
| 9 | Follow-up in Ask AI | Not run in the panel. The same question, “Who said that?”, was asked on the evaluation page on 27 December (case followup-01). Grok read the transcript again and named Salim Adel at 00:08 and Hala Omar's question at 00:00, both with matched quotations | Answer correct. How the panel shows it was not seen |

- Slip in the water report: “replacements are flagged with the reason retained”. SL-110 §2 keeps the reason for each exclusion, not for replacements. The reference was shown as matched.
- Time: the water comparison took up to about three minutes, and the tester found it slow. The tool took 4 ms, so nearly all of the time was spent waiting for the provider. The exact time was not measured.

The three reports are stored unchanged in [evals/recorded](evals/recorded). Every statement was compared with its passages again in Phase 6A. The [baseline](evals/BASELINE.md) has the counts.

## Phase 5 changes for the Phase 4 findings

Checked by automated tests, and by the session above where it says so.

| Finding | Change |
| --- | --- |
| Wrong publication order (test 5) | `compare_sources` returns the computed order, the instructions forbid working it out, and the app lists the order below answers that cite several sources. Reports build their timeline from the records |
| Agreement overstated (test 10) | In comparisons and reports, an agreement whose evidence comes from one source is flagged. An agreement that names one source too many is not detected |
| Follow-up references flagged as if never retrieved (test 10) | They are now marked as retrieved earlier in this chat and counted separately |
| One passage listed twice (test 3) | Citations of one passage with and without a quotation share an entry. One with a warning stays separate |
| English text laid out right to left (test 2) | App components set the direction from the known language. The SDK's own chat answers are unchanged |

## Failures and diagnosis

- Display: an English paragraph that begins with an Arabic outlet name was laid out right to left (test 2, SL-108 paragraph). The SDK sets the direction of its own answer text. No content was lost.
- Display: SL-108 §1 is listed twice in test 3, once with a quotation and once without. The app treats these as separate references, so the summary count can exceed the number of passages.
- Diagnosis: until 17:05 local the logger recorded HTTP status but not tool errors, because responses are compressed. It was corrected in the container. Tests 2 and 3 were checked by replaying their calls. Extra A was not replayed.
- App limit: a normal detailed comparison (test 10) exceeded the cap of 16 checked references, so later references went unchecked. The warning worked, but the cap is too low for this kind of question. Not changed during this session.
- Retrieval gap: in test 5 the search “coastal rail stations” returned SL-101, SL-102 and SL-105 but not the Arabic SL-108. The rail line's name is matched across languages, but “stations” is not. The model still found SL-108 through get_statistics and read it. Not changed during this session.
- Retrieval gap: in test 6 the searches “water use tariff” (English) and “استهلاك المياه تعرفة” (Arabic) returned nothing, because a search needs every significant word to match. The model found SL-110 and SL-106 through a broader “water supply” timeline. Not changed during this session.
- Model behavior: the test 10 follow-up made no tool calls, so it was answered from the earlier conversation. The app flagged all 6 references with No matching tool evidence on this turn, as designed.
- Model behavior: in test 5 the model misdescribed the publication order of the sources. The sentence had no reference, so the app could not flag it.
- Model behavior: the English question in Extra A was answered in Arabic after one English sentence. The app instructs the model to reply in the question's language. Seen in all 3 later answers of this kind too: test 7, its repeat in test 12, and test 8. In each case a single Arabic source was in scope. English questions over the whole library were answered in English.
- Display, more noticeable after the language fix: the test 8 retest was an English answer that began with an Arabic name, so the whole paragraph was laid out right to left and is hard to read. The SDK sets the direction from the first letter. Reviewed and left as is.
- Streaming: the stopped answer in test 10 showed text before the answer was complete. Whether text appears gradually was not confirmed by the tester.
