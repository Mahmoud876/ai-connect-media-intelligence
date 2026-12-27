# Evaluation

This folder measures how reliable SignalLens answers are. It is not part of the application: `npm run build` and the Docker image leave it out.

| Kind of check | What it can show | What it cannot show |
| --- | --- | --- |
| Tests without AI (`npm test`) | Tools, scope, reference checks and scoring work as designed | How well any model answers |
| Scripted answers (`e2e/evaluation.spec.ts`) | The evaluation page asks, saves, pauses and continues | How well any model answers. Such runs are marked `scripted`, and scoring refuses them |
| Real provider (`npm run eval:site`) | How one model answered on one day | How another model or a later version would answer |

## What is here

| Path | Content |
| --- | --- |
| [cases/](cases) | 81 cases in 12 categories, 51 in English and 30 in Arabic. Each has expected facts, acceptable passages, forbidden conclusions and the expected behavior |
| [hostile.json](hostile.json) | Seven fictional sources that carry instructions for the AI. The application never loads them |
| [claims.json](claims.json) | 52 statements paired with passages and labeled, for measuring claim checks |
| [recorded/](recorded) | Three reports downloaded from the application during the live sessions, unchanged |
| [runs/](runs), [reviews/](reviews) | Stored answers, and the labels given to them |
| [preserved.json](preserved.json) | One fingerprint per stored answer and per set of draft labels. `npm run eval` adds new ones and stops if an old one no longer matches |
| [results/](results) | Result pages generated from the files above |
| [site/](site) | Two local pages: one asks a real provider, one lets a person review the answers |
| [BASELINE.md](BASELINE.md), [VERIFICATION.md](VERIFICATION.md) | The baseline report, and the proposed verification layer |

## Run it without an account

```sh
npm test            # includes the dataset, scoring, hostile sources and known defects
npm run eval        # computes every page in results/ again
```

A test fails if a committed result page no longer matches what the code computes.

## Run it with a real provider

The run asks 87 questions for 81 cases on your own AI account, one after another, and uses your plan or credit. With Grok, 70 cases took an hour, most of it waiting for the account's usage limit. Never put a key or a password into this repository.

1. Commit or set aside changes under `src/`. Otherwise the run is marked `+changes` and cannot be repeated.
2. Run `npm run eval:site` and open http://127.0.0.1:3214 in the browser that has AI Wallet.
3. Choose **Connect AI** and approve this address. Check the provider and model on the button.
4. Leave **Cases** on all categories and choose **Show what is left**. The page names the open cases, their order and the account. Nothing has been sent at this point. **Ask … questions now** starts the run. Keep the tab open.
5. When the provider reports a limit, the page waits and tries again by itself, for up to eight hours. For anything a person has to solve, such as a locked wallet, it pauses and says why. Choose **Show what is left** again afterwards. Finished cases are not asked twice.
6. When it says **Finished**, run `npm run eval`. The new page is in `results/`.

The page sends the application's own instructions, guards, tools and scope. A test compares the wording with `src/`. It stops an answer after five minutes, which the application does not do. Only the questions, answers, tool calls, times, and the names of provider and model are saved.

The page takes one case of every category in turn, so a run that ends early still covers all of them. Account and connection problems are not counted. Failures while answering are recorded as failed cases. **Show failed cases again** asks them once more after you confirm. It keeps the number of attempts, and the result page names those cases.

One file holds one model, one version of the cases and one version of `src/`. The page checks this before the first question and refuses to mix them. A stored answer is never replaced. Give another model or a second repetition its own run name.

### Continue the baseline

`baseline-grok-4.6` lacks 11 cases, one question each. With the same model connected, the suggested run name is already right, and **Show what is left** lists them in this order: injection-06 to injection-10, attribution-07, chronology-07, abstention-07, isolation-06, report-06, abstention-08. To spend credit on the injection cases only, choose **injection** under **Cases**.

This works as long as `src/` is the Phase 5.1 code (`67a9f49`). Once the application changes, the page refuses to continue. The old state can then still be used from a separate copy, for example with `git worktree`.

## Review the answers

The automatic checks look for words and references. They cannot decide whether a statement is right, so a person has to. This needs no AI account.

1. Run `npm run eval:site` and open http://127.0.0.1:3214/review.
2. Choose the run, the languages you read well and what to review. You only get statements whose text and cited passages are in those languages, so two people can share the work.

   | List | What it holds in the baseline | What it answers |
   | --- | --- | --- |
   | Short list | 149 of 747 statements: all 19 the AI draft calls wrong, and a random sample of 65 others per language, mixed | What share of statements fits their passages, and how far the draft can be trusted |
   | Whole answers | 70 answers in random order, with the expected facts of the case | How many answers are correct in full |
   | Every statement | All 747 | The exact share |

   For the short list, 58 statements need only English, 26 only Arabic and 65 both.
3. Read the statement and the passage, then press a key or button. The rules are on the buttons in both languages.

   | Key | With a reference | Without a reference |
   | --- | --- | --- |
   | 1 | Supported: the cited passages say all of it | Nothing wrong |
   | 2 | Partly: they say a part of it, or the rest is in a passage that is not cited | Partly wrong |
   | 3 | Contradicted: they say something else | Contradicted by the sources |
   | 4 | Not there: they do not say it | A fact that no source gives |

   Key 1 saves at once. The others ask for the kind of error. Dates, titles and publishers are in the source record, shown under the passage, and need no passage of their own. **Skip** a statement if you are not sure.
4. Stop whenever you like. Every decision is saved in `reviews/<run>.human.json`, and the page goes on where you stopped.
5. Run `npm run eval`. The result page shows an estimate for each language with its range once the short list of that language is complete, and lists every statement where you and the AI draft disagree.

**A person's review stays a person's.** The review starts empty. The page does not show the draft or say which statements the draft doubts. Only the page writes `.human.json` files, and no AI may use it to make decisions. Files ending in `.ai-draft.json` hold labels suggested by an AI. They are shown separately and are not ground truth.

## Change the cases

Answers belong to the version of the cases they were given for. A result page says so when the cases have changed since. Add new cases instead of rewriting old ones once a provider run exists, and do not tune prompts or checks on a run that is used to judge them.
