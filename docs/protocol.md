# AgentLab study plan

**Status — development only.** The held-out model evaluation has not begun. The controllers completed [an initial trial](planning.md) and [a second development comparison](workflow.md). The [run-order preview](schedule.md) is ready. The held-out experiment requires a separate freeze.

## Question and contrast

Does retrieving past, successful development examples improve exact task completion over the same planning agent without examples? The primary comparison is retrieval plus planning versus planning alone. Raw page text versus a structured interface is an engineering check. It cannot answer the memory question.

## Task population

One shared browser application implements three synthetic workflows. The shop places an order, the studio books a slot after a review step, and the operations dashboard saves a report. Each requires finding a group, comparing five records and committing once. The browser starts fresh for every trial. The actor sees text and allowed button labels. The scoring code and hidden numeric records stay outside the page.

| Environment | Development | Held out |
| --- | ---: | ---: |
| Store | 8 | 12 |
| Booking | 8 | 12 |
| Reports | 8 | 12 |

Each domain has five goal templates and four data arrangements per template. Development tasks minimize one field or maximize another. Held-out tasks combine a constraint and an objective. Record IDs are unique. The UI flows, values and group names recur, so the study measures transfer to new combinations of constraints within familiar interfaces. It does not test new sites or unrestricted browsing.

The practice laptop example is excluded from retrieval and scoring. Scripted UI tests may check all templates against the deterministic answer key. Do not ingest these tests, screenshots, or traces into agent memory. The development runner accepts only development records. Held-out instructor labels must stay outside prompts and retrieval.

## Comparison plan

1. Structured reactive controller with no cross-task state.
2. The same observations and controller with an explicit short action plan.
3. Planning plus a fixed read-only bank of successful development examples. Strip record IDs and values that identify a fixture, store the provenance of each example and log retrieved IDs. Use the same bank for the entire evaluation.
4. The retrieval agent with one opportunity to revise its next action after an observable stall or rejected action. A completed duplicate transaction is already a failure.
5. Exploratory control added during development: the structured controller with the same retry rule and no planning or memory.

In workflow-v2 all arms use a single-actor browser executor. Once a receipt appears it blocks further clicks. A blocked proposal consumes its call. The agent must still choose Finish. Count these blocks independently from explicit retry rejections. The model sees all the original actions and receives no score. This safeguard assumes synchronous receipts on a single local page.

Keep model digest, action choices, page representation, message template outside the intervention, compute limits and scoring equal across variants. Include planning, retrieval context and recovery in token and call budgets. Do not provide the true answer or judge output during a task.

## Measurement

Exact success requires exactly one receipt for the correct record and a model-issued Finish. Wrong records, duplicates, premature completion, missing completion and timeouts fail. Terminate after a duplicate. Keep technical failures in the denominator and record the error. Stop the batch after three consecutive technical failures and investigate before resuming. Never replace a completed trial with a better run.

Current development settings use local Qwen 2.5 3B, seed 42, temperature zero, 4,096 context tokens, at most eight calls, 64 output tokens per call, 512 generated tokens and 8,192 input tokens per trial. The development runner checks cumulative input after each response and uses a 120-second inference deadline per task. Browser cleanup and screenshots are outside the recorded task time. Before freezing, enforce the wall-time limit by cancelling overdue browser operations. The current driver checks the deadline at scoring and rejects late results. Verify token accounting across all variants.

Report matched wins, losses, ties and percentage-point differences by task and domain. Log elapsed time, calls, input/output tokens, and failure type. Summarize repeated trials within each task before comparing variants. Use a sensitivity analysis leaving out each held-out template family. There are only three independent constraint patterns reused across domains. Avoid significance or broad generalization claims.

## Before any held-out inference

- Keep exploratory verification separate from the primary retrieval contrast. The [reversed comparison](repeatability.md) reproduced the grades. Retain rejected actions and token counts to track order effects.
- Lock a copy of the prompts, code revision, model digest, scoring rules, task hashes, retrieval bank, budget enforcement and randomized run order. Specify repeat count using development runtime.
- Require a manifest check before execution. Isolate the scorer, reject memory writes and test for leakage. Validate crash recovery and duplicate-run prevention.
- Save all trials and deviations. Keep evaluation traces out of subsequent development. A protocol change after viewing results needs a new, untouched evaluation set.
