# Baseline of the Phase 5.1 application

**The provider baseline is not complete: 3 of 81 cases have answers from a real model.** What needs no AI has been measured in full. `src/` is unchanged since commit 2433677, so every number describes the application as reviewed in Phase 5.1.

## What was measured

| Kind | State | Details |
| --- | --- | --- |
| Without AI: search, scope, scoring, claim checks | Complete | [results/without-ai.md](results/without-ai.md) |
| Scripted answers | Pass or fail only, no accuracy | [e2e/evaluation.spec.ts](../e2e/evaluation.spec.ts) |
| Real provider, from the manual live sessions | 3 comparisons, Grok with grok-4.6, 26 December 2026 | [results/2026-12-26-grok-reports.md](results/2026-12-26-grok-reports.md) |
| Real provider, all 81 cases | **Not run** | [How to run it](README.md#run-it-with-a-real-provider) |

## What three real answers show

They are too few for a rate. The same rail topic appears twice, once per language. The support labels are a **draft by an AI** that no person has confirmed.

| Measure | Observed |
| --- | --- |
| Citation validity | All 113 references matched a passage that had been retrieved |
| Citation supports the statement | 80 of 90 statements. 7 were supported in part and 3 contradicted their passage |
| Contradictions | Every case showed both accounts and picked no winner |
| Source coverage | Every selected source was cited |
| Language | Every answer was in the requested language |
| Completely correct answers | None of the three |
| Source attribution | 2 of the 10 errors: words said to the council given as said to a newspaper, and a role that the transcript does not give |
| Tools | One `compare_sources` call each, without an error |
| Time | Not measured. The third comparison took up to about three minutes and felt slow to the tester |
| Missing answers, injection, follow-ups, isolation | No real answer yet |

The main result: **a matching reference says little about whether the statement is right.** The application showed **References matched** on all 90 statements, including the 10 that do not fit.

| Kind of error | Statements | Regression cases |
| --- | --- | --- |
| Part of the statement is in a passage that is not cited | 2 | report-01 |
| Opening day assumed for a source that names no day | 2 | report-02, chronology |
| Wrong speaker, listener or role | 2 | report-02, attribution |
| Wrong detail | 2 | report-02, report-03 |
| Wrong time of an event | 1 | report-01, chronology |
| Photographs called undescribed | 1 | report-02 |

An agreement that names one source too many, seen in Phase 4, is covered as well.

## What the checks without AI show

- **Search.** 84 of 89 expected facts can be reached with the prepared searches. The gap is between languages: English words found an Arabic source in 2 of 6 searches, and Arabic words found an English source in 6 of 12. Within one language it was 54 of 56. A model can work around this by trying other words or reading the inventory.
- **Scope.** Instructions planted in seven sources could not widen the scope through any tool, whatever arguments followed. This holds for any model, because the server enforces it.
- **Claim checks.** Rules without a model flagged 6 of the 10 wrong statements and 8 of the 80 correct ones. See the [proposal](VERIFICATION.md).

## Defects found in the application

All were left as they are, so the baseline measures the reviewed code. The first two have tests that will report when they are fixed ([known-defects.test.ts](../tests/known-defects.test.ts)).

| Defect | Effect |
| --- | --- |
| `get_timeline` fails when more than eight publications match | The tool promises 16, but its output rule still allows eight. A timeline of the whole library returns INVALID_EVIDENCE and no entries, unless the model asks for eight or fewer |
| A source that contains the name of a tool blocks every result it appears in | The protection against leaking tool names withholds the whole result. One article containing “get_source” can hide honest sources from a search. No current source does |
| No time limit for a silent provider | The application waits until the reader presses **Stop** |

## Limits of this baseline

- The sources are fictional, 16 in number and short. Real reporting is longer and less tidy.
- The cases were written by the same hand as the checks, with the documented failures in mind.
- The automatic checks look for words. They can miss a wrong statement and suspect a right one, so no accuracy is claimed from them.
- One attempt per case does not show how much a model varies. A second run under another name would.
