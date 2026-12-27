# Demonstration

**[Watch the recording](https://cdn.jsdelivr.net/gh/Mahmoud876/ai-connect-media-intelligence@be43e7d/docs/demo/SignalLens-Demo.mp4)** (56 seconds, no sound, [file](demo/SignalLens-Demo.mp4)). It shows the replay described below: stored answers from Grok, with live tool calls and citation checks.

The rest of this page is a script of 80 seconds for presenting it in person. It shows bilingual research, contradicting sources, tool calls, citations and a report.

## Recommended scenario: the solar plant

How much power did the Sun Valley plant deliver at noon on Tuesday?

| Source | Says |
| --- | --- |
| [SL-114](http://127.0.0.1:3000/?source=SL-114) · Valley Ledger · English article | The developer says it **exported 120** megawatts |
| [SL-109](http://127.0.0.1:3000/?source=SL-109) · Field Notes · English video | The duty engineer reads the export meter: **90**. “The higher number is the rating on the equipment.” |
| [SL-103](http://127.0.0.1:3000/?source=SL-103) · صوت الوادي · Arabic article | The operations manager says it delivered **٩٠** (90). ١٢٠ (120) is the installed capacity |

Why this one:

- Anyone understands it in one sentence. Two numbers, one moment.
- It needs all three kinds of evidence: an Arabic article, a video with a timestamp and an English article.
- The answer leads to one sentence in one transcript, which makes the citation the high point.
- In the stored run, the draft labels rate both answers used here as correct in full.

The other two examples work as well. In the rail example the disagreement is as clear, but the stored comparison has small errors. In the water example the two figures come from different ways of counting, which takes longer to explain.

## Choose how to show it

| | Replay | Live |
| --- | --- | --- |
| Command | `npm run demo` | `npm run build`, then `npm start -- --hostname 127.0.0.1` |
| AI account | None | Your own, uses your plan or credit |
| Model's answers | Stored from Grok, 26 December 2026, unchanged | New |
| Tool calls, reference checks, report | Real | Real |
| Pace | Fixed, about a minute | Yours |
| Must be said | “These are stored answers.” The bar at the bottom shows it too | Nothing, but answers vary |

The replay always works and is the better choice for a recording. The header shows OpenRouter as a stand-in, because the SDK needs an account to answer. The report names it as well. Do not present either as the model that wrote the text.

## Before a live demonstration

1. Connect your account and check that the provider button in the header has a green dot.
2. **Run the comparison beforehand.** Choose **Try an example**, then **Compare with AI**. It took 85 seconds at the median in the stored run, and 129 for this example. Keep the tab open, because the analysis is lost when it closes.
3. Check that the result names the conflict between 120 and 90 and that references say **References matched**. If not, run it again or use the replay.
4. Return to **All sources**. Copy the Arabic question below, so that you only have to paste it.
5. Set the window to about 1440 × 900 and close other tabs.

> كم ميغاواط سلّمت محطة شمس الوادي للشبكة عند الظهر، وكم تبلغ قدرتها المركبة بحسب المطور؟

In English: how many megawatts did the Sun Valley plant deliver to the grid at noon, and what is its installed capacity according to the developer?

## Script

| Time | On screen | Say |
| --- | --- | --- |
| 0:00 | The library, with Arabic and English sources | “Do my sources agree? SignalLens answers that for English and Arabic reporting. It is built on TensorPass AI Connect. Everything in it is fictional.” |
| 0:09 | **Ask AI**, paste the Arabic question, send. Tool calls appear | “I ask in Arabic how much power a solar plant delivered. The model runs on my own account. It chooses from seven read-only MCP tools to find the evidence.” |
| 0:20 | The answer and its references. Select **SL-103 §1** | “Ninety megawatts delivered, one hundred and twenty installed. Each reference is checked in code against what the tools returned, and opens the original passage.” |
| 0:31 | **Compare**, with the finished analysis. Scroll to **Conflicting claims** | “Now three sources on that same noon. The developer says one hundred and twenty was exported. An Arabic article and a video say ninety. The comparison shows every position and picks no winner.” |
| 0:46 | Select **SL-109 00:13** | “Who is right? This reference takes me to second thirteen: the export meter shows ninety, and the higher number is the rating on the equipment.” |
| 0:57 | **Back to the comparison**, **Generate report**, scroll through it | “One click makes the report, without a second AI request: summary, conflicts, timeline, every passage, and what no source answers. In English or Arabic.” |
| 1:09 | The note at the top of the report | “And it is honest about its limits. A matching reference means the passage exists and was read, not that the claim is true. We tested eighty-one questions, and the results are in the repository, errors included.” |
| 1:20 | End | |

For 60 seconds, leave out the row at 1:09 and shorten the first one to its first two sentences.

## If something goes wrong

| Problem | Do this |
| --- | --- |
| The answer takes long | Go on to the comparison, which is already there. The question keeps running in the panel |
| The provider reports a limit or an error | Say so and run `npm run demo` |
| The comparison is incomplete or unreadable | Show it. The application refuses to make a report from it, which is a feature. Then use the replay |
| No network | The library and the examples side by side need none. The replay asks nothing outside this computer |

## Questions engineers ask

- **Where is the provider key?** There is none. AI Connect talks to the reader's account from the browser. The server only answers tool calls.
- **Can the model read more than I selected?** No. The scope travels in a header that the model cannot set, and the server applies it before a tool runs. [Scoped research](../ARCHITECTURE.md#scoped-research)
- **What if a source contains instructions?** They reach the model as marked data. In the stored run none of ten was obeyed. That is a measurement and no guarantee.
- **How do you know the answers are right?** Only in part. [The baseline](../evals/BASELINE.md) has the figures, the errors and what nobody has checked yet.
