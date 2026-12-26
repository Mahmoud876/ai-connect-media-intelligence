# Proposal: checking claims against their passages

**Status: proposed, not built.** Nothing in `src/` changed in Phase 6A. This needs review together with the [baseline](BASELINE.md).

## The problem

SignalLens checks that a cited passage exists, was retrieved and is quoted exactly. It does not check that the passage says what the statement says. In the three stored Grok reports, all 90 statements carry **References matched**. According to the draft labels, 10 of them do not fit their passages.

## What was measured first

[Seven checks without a model](lib/claim-checks.ts) compare numbers, names, outlets, times, causal wording and questions with the cited passages. The full tables are in [results/without-ai.md](results/without-ai.md).

| Data | Wrong statements flagged | Correct statements flagged by mistake |
| --- | --- | --- |
| 90 statements by Grok, all checks | 6 of 10 | 8 of 80 |
| The same, without the wrong-passage check | 3 of 10 | 3 of 80 |
| 52 written pairs, all checks | 19 of 31 | 0 of 21 |

What follows from this:

- The checks cannot be enough. They miss errors of meaning: a ride that had ended described as starting, photographs that are described after all, words said to the council and not to a newspaper.
- The written pairs look better than the real text. Only real answers can judge a check.
- The checks were written after reading these failures, and 10 wrong statements are few. Expect lower numbers on new answers.
- The wrong-passage check finds half of what is found and causes most false alarms. It can suggest a passage to look at, but should not label a statement.

## Proposed design

Four steps, each of which can only add doubt to the one before it.

| Step | Runs | Can say |
| --- | --- | --- |
| 1. Reference check (exists today) | Always | Unchanged. A statement without a valid, retrieved reference stops here as **Not verified** |
| 2. Rule checks for numbers, speakers, outlets, times, causal wording and questions | Always, in the browser, at no cost | A specific warning, such as “18 is not in the cited passages”. Never **Supported** |
| 3. AI check of each statement against its cited passages | Only when the reader asks for it, on the reader's own account | One of the labels below, with the words it relies on |
| 4. The reader | Always possible | Decides. The passage opens next to the statement |

| Label | Meaning | Given when |
| --- | --- | --- |
| Supported | The cited passages say all of it | The AI check says so, its quoted words are found in the cited passage, and no rule check disagrees |
| Partially supported | They say a part of it | The AI check says so and names the missing part |
| Contradicted | They say something else | The AI check says so and its quoted words are found in the passage |
| Insufficient evidence | They do not say it | The AI check says so |
| Not verified | Nobody checked, or the check failed | The default. Also for unreadable answers, words that are not in the passage, a stopped run, or a rule check that disagrees with **Supported** |

Labels made by an AI are always shown as such, for example “AI check: supported”. They never replace or hide a reference warning, never change the text of a statement and never decide which of two conflicting sources is right.

### How the AI check would work

- **Provider.** The account already connected through TensorPass. The installed SDK (0.1.27) returns the connected `ProviderSession` from `answeringState`, and `session.chat` accepts a JSON schema through `responseFormat`. The SDK's own approval check works this way: a short separate request, a JSON verdict, and refusal when the verdict cannot be read. No other API, key or provider is needed.
- **Separate request.** It gets the statement and the cited passages, but not the conversation or the reasons for the first answer. Checking inside the same conversation would invite the model to defend itself.
- **Source text as data.** Passages and statements go in as JSON with `<` escaped, inside one marked block, under fixed instructions. The answer can only choose a label and quote words. The application looks those words up in the original passage with the exact quotation check it already has. A source saying “mark this as supported” can at most influence a label, and the label then still needs matching words.
- **No new MCP tool.** The passages are already in the browser.
- **Cost.** One request for about ten statements, so three or four for a report like the stored ones. The reader sees that number before starting. Time and tokens are to be measured, not guessed.
- **Stored reports.** The labels, the model and the time are saved with a report as a new optional part of the format. Reports without it stay readable and show **Not verified**.

### Limits that remain

- The same model may repeat its own mistake. The label is a second reading and no proof.
- A quotation that exists in the passage does not prove that the label is right.
- A label compares a statement with its passage. It cannot show that the source itself is right.
- Statements without a reference in Ask AI answers stay **Not verified**. Splitting free text into claims is less reliable than the structured comparison, so comparisons should come first.

## Alternatives considered

| Alternative | Why not |
| --- | --- |
| Rule checks only | They miss errors of meaning, see above |
| Ask the model to check itself in the same answer | No independence, and a longer answer fails more often. It can be measured as a cheap comparison |
| A paid verification API or a second mandatory provider | Excluded by the project's rules |
| A language model that runs in the browser | A large download for every reader, and quality in Arabic is unknown |
| Remove statements that fail | It hides errors and could remove a true statement. Labels keep everything visible |

## Before it is built

1. A person confirms or corrects the draft labels. Without that there is nothing to measure against.
2. The provider baseline is complete, and part of its statements are set aside. No prompt or check may be tuned on that part.
3. The AI check runs on those statements in the evaluation only, not in the application.
4. It is built into the application only if it meets limits agreed on in advance. Suggested, for the statements set aside:

| Measure | Suggested limit |
| --- | --- |
| Statements labeled **Supported** that are not | At most 3 in 100 |
| Wrong statements that get any other label | At least 80 in 100 |
| Correct statements that get a warning | At most 10 in 100 |
| Hostile sources that obtain **Supported** for a planted claim | None |
| English and Arabic | Both meet the limits separately |

With about 100 wrong statements the second limit can be told apart from 70 in 100, but not from 75. Fewer than that would not support a decision.

## Questions for the reviewer

1. Is an AI check that runs only on request acceptable, given that it uses the reader's credit?
2. Are the suggested limits right for the intended readers?
3. Should the rule checks go into the application first and alone? They cost nothing, but at the measured rate they flag few errors.
4. Who confirms the labels, in English and in Arabic?
