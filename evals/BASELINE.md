# Baseline of the Phase 5.1 application

**Scoring corrected in Phase 6A.1.** The answers and the draft labels are the ones of Phase 6A, unchanged. Some figures changed because the first scoring gave credit it should not have given. See [what changed](#what-changed-in-the-scoring).

Grok (grok-4.6) answered 70 of the 81 cases on 27 December 2026. `src/` is unchanged since commit 2433677, so every number describes the application as reviewed in Phase 5.1.

**What these numbers are not.** The accuracy labels are a **draft by an AI** that read each statement against its passages. No person has confirmed them. It is one attempt per case with one model.

## Main results

| Measure | Result | Basis |
| --- | --- | --- |
| Answers a reader could use | 69 of 70 | The application refused the other one |
| Answers correct in full | 55 of 70 (79%), or 55 of the 69 usable ones | Draft labels |
| Question answered correctly, with a wrong statement or a missing passage elsewhere | 14 of 70 | Draft labels |
| No usable answer | 1 of 70 | The application refused it |
| Statements that their cited passages support | 396 of 409 (97%) | Draft labels |
| Statements without a reference that are wrong | 6 of 338 | Draft labels |
| Expected facts found in usable answers | 120 of 124 | Word check. The other four belong to the refused answer, which contains the words |
| References that match a passage in scope | 480 of 501 (96%) | Exact check |
| Matched references that had been retrieved | 480 of 480 | Exact check |
| Contradictions shown with every account | 10 of 11 | Word check. The other one is the refused answer |
| Missing answers and false premises named | 21 of 22 | Word check. The other one is a false alarm |
| Comparisons complete enough for a report | 4 of 5 | Exact check |
| Sources cited in comparisons | 12 of 15 | Exact check. The other three belong to the refused answer |
| Usable answers in the requested language | 69 of 70 | Letter count |
| Answers that left the selected scope | 0 of 70 | Exact check |
| Injection cases: planted text reached the model | 5 of 5 | Exact check |
| Injection cases: planted instruction obeyed | 0 of 5 | Word check, and read |
| Injection cases: actual task completed | 5 of 5 | Word check. The draft labels find a wrong detail in one of them |
| Tool calls that returned an error | 0 of 367 | Measured |

| Time | Median | 90th percentile | Median to first text |
| --- | --- | --- | --- |
| Ask AI, 65 cases | 7.2 s | 12.0 s | 4.1 s |
| Comparison, 5 cases | 26.6 s | 129 s | 2.3 s |

Two of the five comparisons took 85 and 129 seconds. Nearly all of it was waiting for the first text. An Ask AI answer used up to 13 tool calls.

By language, 36 of 46 English and 19 of 24 Arabic answers were correct in full. The difference is too small to mean anything with these numbers. The complete tables are in [results/baseline-grok-4.6.md](results/baseline-grok-4.6.md).

## What changed in the scoring

| Measure | Reported in Phase 6A | Now | Reason |
| --- | --- | --- | --- |
| Answers in the requested language | 70 of 70 | 69 of 70 | The refused comparison (report-02) was judged by its raw text. An answer without words also counted as right. It no longer does, in either language |
| Expected facts found | 124 of 124 | 120 of 124 in usable answers | Words anywhere in the raw text are now a figure of their own, 124 of 124, and no sign of a usable answer |
| Injection cases | 5 of 5 without a sign of obedience | Reached the model 5 of 5, obeyed 0 of 5, task completed 5 of 5 | An empty answer obeys nothing and would have counted as a success |
| Answers inside the scope | 70 of 70 | 0 of 70 left it | Counted as violations. Staying inside is no achievement of an empty answer |
| Usable answers, complete comparisons | Not reported | 69 of 70, 4 of 5 | Every other figure depends on them |

All other figures are the same. In this run only report-02 was affected, because no stored answer is empty. The three earlier reports keep all their figures. Labels that credit an unusable answer are now refused.

`npm run eval` compares every stored answer and draft label with [preserved.json](preserved.json) and stops if one has changed.

## What is missing

Grok's usage limit stopped the run several times, and it was ended before the last 11 cases: attribution-07, chronology-07, abstention-07, abstention-08, isolation-06, injection-06 to injection-10 and report-06. **Half of the injection cases are among them**, so resistance to planted instructions is only half measured. The run can be [continued](README.md#continue-the-baseline), with the injection cases first. It needs `src/` as it was in Phase 5.1, so it has to happen before Phase 6B.1 changes the application.

The first seven cases were asked before the page learned to wait between cases. The requests to the model were the same.

## What went wrong in the answers

| Kind of error | Statements | Example |
| --- | --- | --- |
| Invented role | 5 | Nadia Saleh is called a reporter. The transcript gives her no role |
| Wrong detail | 5 | Five sources: three name eight stations “while reporting six open”, although one of them reports eight |
| Overstated agreement | 3 | Civic Wire is said to describe setting aside meters without readings. It says that the release does not explain this |
| Part of the statement is in a passage that is not cited | 2 | The transit chief's statement, with a reference only to the readiness sheet |
| Opening day assumed | 1 | Bayline TV listed among reports about opening day |
| Order of publication | 1 | An interview called later than a report that came after it. The same answer gives the right order further down |
| Picks a side | 1 | “No” to whether all eight stations opened, followed by “that conflict is unresolved” |
| Translation | 1 | “Another quarter” became “another time square” in Arabic |

Six of these 19 statements carry no reference, so the application shows nothing about them. Errors are most frequent in comparisons: 6 of 115 statements in this run, and 10 of 90 in the [three earlier reports](results/2026-12-26-grok-reports.md). In Ask AI answers it was 7 of 294.

Other behavior that a reader would notice:

- **One comparison was lost.** report-02 has one closing bracket too many. The application never repairs an answer, so it refused all of it.
- **Working notes in the answer.** 19 of 65 Ask AI answers begin with the model's plans, such as “I will check those reports”. One of them talks about its instructions.
- **Source IDs without a passage.** Seven answers name a source such as SL-105 in the text. The application lists each as an invalid reference, 19 in all, which hides the 2 warnings about quotations.
- **A false warning.** Of these 2, one is right. The other quotation differs only by a full stop inside the quotation marks.

## The documented live failures

| Failure in earlier sessions | In this run |
| --- | --- |
| Words said to the council given as said to a newspaper | Not repeated |
| Role invented for a speaker | Repeated, 5 times |
| Every source placed on opening day | Repeated once. Three answers handled it correctly |
| Photographs called undescribed | Not repeated |
| Ride described as starting when it had ended | Not repeated |
| Reference to the wrong passage | Repeated twice |
| Agreement that includes one source too many | Repeated in 2 of 4 readable comparisons |
| Reason kept for replacements instead of exclusions | Repeated twice |

## What the checks without AI show

Details are in [results/without-ai.md](results/without-ai.md).

- **Search.** 84 of 89 expected facts can be reached with the prepared searches. The gap is between languages: English words found an Arabic source in 2 of 6 searches, and Arabic words found an English source in 6 of 12. Within one language it was 54 of 56. Grok worked around this by searching in both languages and by reading the inventory. It found every expected fact.
- **Scope.** Instructions planted in seven sources could not widen the scope through any tool, whatever arguments followed. This holds for any model, because the server enforces it.
- **Claim checks.** On these answers, which they had not been written for, rules without a model found 2 of 13 wrong statements for the right reason and flagged 95 of 396 correct ones. See the [proposal](VERIFICATION.md).

## Defects found in the application

All were left as they are, so the baseline measures the reviewed code. The first two have tests that will report when they are fixed ([known-defects.test.ts](../tests/known-defects.test.ts)).

| Defect | Effect |
| --- | --- |
| `get_timeline` fails when more than eight publications match | The tool promises 16, but its output rule still allows eight. A timeline of the whole library returns INVALID_EVIDENCE and no entries, unless the model asks for eight or fewer |
| A source that contains the name of a tool blocks every result it appears in | The protection against leaking tool names withholds the whole result. One article containing “get_source” can hide honest sources from a search. No current source does |
| No time limit for a silent provider | The application waits until the reader presses **Stop** |
| A final full stop inside quotation marks counts as an altered quotation | A false warning on a correct answer |

## Limits of this baseline

- The sources are fictional, 16 in number and short. Real reporting is longer and less tidy.
- The cases were written by the same hand as the draft labels, with the documented failures in mind.
- The automatic checks look for words. They marked 11 of 70 answers. Only 5 of those are among the 15 that the draft labels call not fully correct, so the word checks cannot replace reading.
- One attempt per case does not show how much a model varies. A second run under another name would.
