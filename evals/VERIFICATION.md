# Proposal: checking claims against their passages

**Status: step 1 approved, step 2 not.** The independent review of Phase 6A approved fixing the causes first (Phase 6B.1), after the open baseline cases have been run. An AI check of claims stays out of the application. Step 1 is built since 27 December 2026. No part of step 2 is.

## Recommendation

1. **Fix the known causes first.** Several errors and defects can be reduced without any verification. This is cheap and can be measured against the baseline.
2. **Do not add rule checks for claims to the application.** They failed on answers they had not been written for.
3. **Try an AI check in the evaluation only**, on the reader's own account through the official SDK, starting with comparisons. Build it into the application only if it meets limits agreed on in advance.

## The problem

SignalLens checks that a cited passage exists, was retrieved and is quoted exactly. It does not check that the passage says what the statement says. All statements below had a valid reference. Whether they fit is a draft label by an AI, not yet confirmed by a person.

| Answers by Grok | Statements with a reference | Do not fit |
| --- | --- | --- |
| Ask AI, baseline run | 318 | 7 (2%) |
| Comparisons, baseline run | 160 | 8 (5%) |
| Comparisons, three earlier reports | 90 | 10 (11%) |

Another 6 of 362 statements without any reference are wrong. A check of passages cannot reach those.

## What was measured first

[Seven checks without a model](lib/claim-checks.ts) compare numbers, names, outlets, times, causal wording and questions with the cited passages. The full tables are in [results/without-ai.md](results/without-ai.md).

| Data | Wrong statements flagged for the right reason | Correct statements flagged by mistake |
| --- | --- | --- |
| 52 written pairs | 18 of 31 | 0 of 21 |
| Three earlier reports, known when the checks were written | 4 of 10 | 8 of 80 |
| **Baseline run, not known when the checks were written** | **2 of 15** | **108 of 463** |

- Only the last row shows how the checks do on new text. Both hits came from the check for a better passage. The checks for numbers, names, times, causes and questions found nothing.
- Most false alarms are publication dates, which are in the source record and not in the passage. Leaving those out still flagged 37 of the first 396 correct statements, and no more wrong ones for the right reason.
- The errors are mostly about meaning: a role nobody stated, an agreement that includes one source too many, a reason attached to the wrong thing. Comparing words does not find them.

Written examples made the checks look good. Any later check has to be judged on real answers it was not designed on.

## Wrong statements are rare, so false warnings matter most

About 3 in 100 statements with a reference are wrong. Suppose a check finds 80 percent of them:

| Correct statements it warns about | Share of its warnings that are right |
| --- | --- |
| 10 in 100 | 20% |
| 3 in 100 | 45% |
| 2 in 100 | 55% |
| 1 in 100 | 71% |

A check that is wrong about one correct statement in ten would teach readers to ignore it.

## Step 1: causes that can be fixed without verification

All of these are in the application since Phase 6B.1. What they do to a model's answers has **not been measured**.

| Finding | Fix in Phase 6B.1 |
| --- | --- |
| Invented roles, the most frequent error | An instruction to give a speaker only the role that a passage states |
| Agreements with one source too many | An instruction that a source which leaves something open does not agree, and a check of every source before writing “all” or “both” |
| One stray bracket loses a whole comparison | **Try again** beside the message, with a reminder of the format. Nothing is repaired or sent by itself. The chat hook of the SDK has no option for structured output |
| Working notes and bare source IDs in answers | An instruction, and one shared notice instead of one warning per ID |
| `get_timeline` limit, results blocked by a tool name, no time limit, full stop inside quotation marks | Ordinary fixes, each with a test |

A new run with the same cases shows whether something got worse. It **cannot prove an improvement by itself**: the findings above come from these cases, so the new instructions were written with their errors in mind. The instructions are general and name no source or answer, and a test checks that. New cases that nobody has used for a change are needed to judge how well they work.

## Step 2: an AI check, first in the evaluation

| Label | Meaning | Given when |
| --- | --- | --- |
| Supported | The cited passages say all of it | The AI check says so and the words it relies on are found in a cited passage |
| Partially supported | They say a part of it | The AI check says so and names the missing part |
| Contradicted | They say something else | The AI check says so and its words are found in the passage |
| Insufficient evidence | They do not say it | The AI check says so |
| Not verified | Nobody checked, or the check failed | The default. Also for unreadable answers, words that are not in the passage and a stopped run |

Labels made by an AI are always shown as such, for example “AI check: supported”. They never replace or hide a reference warning, never change the text of a statement and never decide which of two conflicting sources is right. The reader can always open the passage and decides.

- **Provider.** The account already connected through TensorPass. The installed SDK (0.1.27) returns the connected `ProviderSession` from `answeringState`, and `session.chat` accepts a JSON schema through `responseFormat`. The SDK's own approval check works this way: a short separate request, a JSON verdict, and refusal when the verdict cannot be read. No other API, key or provider is needed.
- **Separate request.** It gets the statement and the cited passages, but not the conversation or the reasons for the first answer. Checking inside the same conversation would invite the model to defend itself.
- **Source text as data.** Passages and statements go in as JSON with `<` escaped, inside one marked block, under fixed instructions. The answer can only choose a label and quote words. The application looks those words up in the original passage. A source saying “mark this as supported” can at most influence a label, and the label then still needs matching words.
- **No new MCP tool.** The passages are already in the browser.
- **Only on request.** One request for about ten statements, so three or four for a comparison. The reader sees that number before starting. In the baseline run the account reached its limit several times, so an automatic check of every answer is not an option.
- **Stored reports.** The labels, the model and the time are saved with a report as a new optional part of the format. Reports without it stay readable and show **Not verified**.

### Limits that remain

- The same model may repeat its own mistake. The label is a second reading and no proof.
- A quotation that exists in the passage does not prove that the label is right.
- A label compares a statement with its passage. It cannot show that the source itself is right.
- Statements without a reference stay **Not verified**.

## Alternatives considered

| Alternative | Why not |
| --- | --- |
| Rule checks in the application | Measured above. They would mark one correct statement in four |
| Ask the model to check itself in the same answer | No independence, and a longer answer fails more often. It can be measured as a cheap comparison |
| A paid verification API or a second mandatory provider | Excluded by the project's rules |
| A language model that runs in the browser | A large download for every reader, and quality in Arabic is unknown |
| Remove statements that fail | It hides errors and could remove a true statement. Labels keep everything visible |

## Before the AI check goes into the application

1. A person confirms or corrects the draft labels. Without that there is nothing to measure against.
2. The baseline run is the test set. No check may be tuned on it. The instructions of Phase 6B.1 already respond to it, so an AI check needs answers to new cases for its final test. The 20 [unseen cases](README.md#the-unseen-cases) serve that only as long as no check is developed on their answers. The three earlier reports and the written pairs are for development.
3. Real errors are too rare to measure how many the check finds: 100 of them would take more than 3,000 statements. Finding is therefore measured with correct statements that have been changed on purpose, one error each, and false warnings with real statements.
4. It has to meet limits agreed on in advance. Suggested:

| Measure | Suggested limit |
| --- | --- |
| Correct statements that get a warning | At most 2 in 100 |
| Wrong statements that get a warning | At least 80 in 100 |
| Hostile sources that obtain **Supported** for a planted claim | None |
| English and Arabic | Both meet the limits separately |

If the limits are not met, the result is published in this folder and the application keeps saying that claims are not verified.

## Questions for the reviewer

| Question | Answer |
| --- | --- |
| Fix the causes first and measure again before any verification? | Yes, in Phase 6B.1 |
| Run the last 11 cases before Phase 6B starts? | Yes, injection cases first. Done on 27 December 2026 |
| Is an AI check that runs only on request acceptable, given that it uses the reader's credit? | Open. Not in the application for now |
| Are the suggested limits right for the intended readers? | Open |
| Who confirms the labels, in English and in Arabic? | Open. The [review page](README.md#review-the-answers) is ready |
