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
| [results/](results) | Result pages generated from the files above |
| [site/](site) | The local page that asks a real provider |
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
4. Leave **Cases** on all categories and choose **Start or continue**. Keep the tab open.
5. When the provider reports a limit, the page waits and tries again by itself, for up to eight hours. For anything a person has to solve, such as a locked wallet, it pauses and says why. Choose **Start or continue** afterwards. Finished cases are not asked twice.
6. When it says **Finished**, run `npm run eval`. The new page is in `results/`.

The page sends the application's own instructions, guards, tools and scope. A test compares the wording with `src/`. It stops an answer after five minutes, which the application does not do. Only the questions, answers, tool calls, times, and the names of provider and model are saved.

The page takes one case of every category in turn, so a run that ends early still covers all of them. Account and connection problems are not counted. Failures while answering are recorded as failed cases. **Ask failed cases again** keeps the number of attempts, and the result page names those cases.

One file holds one model, one version of the cases and one version of `src/`. The page refuses to mix them. Give another model or a second repetition its own run name.

## Review the answers

The automatic checks look for words and references. They cannot decide whether a statement is right, so a person has to.

1. Run `npm run eval -- review <run>`. It writes an empty form to `reviews/<run>.human.json` and never writes over an existing one.
2. For every statement, open the cited passages in the application and set `label`:
   - `supported`: the cited passages say all of it.
   - `partial`: they say a part of it, or the rest is in a passage that is not cited.
   - `contradicted`: they say something else.
   - `insufficient`: they do not say it.

   Judge what the statement claims. Dates, titles and publishers from the source record need no passage. A statement without a reference keeps `null` unless it is wrong. Give every statement that is not supported a short `error`.
3. For every case, compare the answer with the case file. Set `outcome` to `correct` if everything holds, `partly` if the question is answered correctly but some statement is wrong or lacks its passage, or `incorrect`, and `behavior` to `true` or `false`.
4. Run `npm run eval`.

Files ending in `.ai-draft.json` hold labels suggested by an AI. They are shown separately and are not ground truth.

## Change the cases

Answers belong to the version of the cases they were given for. A result page says so when the cases have changed since. Add new cases instead of rewriting old ones once a provider run exists, and do not tune prompts or checks on a run that is used to judge them.
