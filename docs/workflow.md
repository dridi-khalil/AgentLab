# What changes when the browser gives one next-step hint?

In this development run, Qwen 2.5 3B completed **14 of 24 tasks** with a plan, a retrieved example and a retry. The same controller without a retry completed 10. Planning alone completed 11. Retrieving a previous workflow still showed no consistent benefit.

## Design

The controller now gives one instruction based on visible state. It asks the model to open a group, compare rows, use the selection controls or finish after a receipt. The goal and available action labels remain visible. No row is selected for the model. All configurations share the same judge, eight-call limit, model digest and development tasks. The [study plan](protocol.md) describes the budgets and separation rules.

A separate executor now blocks all clicks once the page shows a receipt. This applies even after the optional retry is spent. A wrong receipt still fails, and the model must explicitly finish. This assumes one serial actor and synchronous updates on the synthetic site. Real concurrent payments would need server-side protection.

## Results

Each configuration ran once, in the order shown. Domain columns show successes out of eight. Calls include the initial plan and any retries. Tokens include input and output across the entire batch.

| Configuration | Store | Booking | Reports | Total | Calls | Tokens | Local run suffix |
|---|---:|---:|---:|---:|---:|---:|---|
| Structured | 2 | 1 | 3 | 6/24 | 145 | 40,674 | 1798659678987 |
| Planning | 5 | 0 | 6 | 11/24 | 100 | 23,469 | 1798659737702 |
| Memory | 2 | 0 | 8 | 10/24 | 99 | 25,181 | 1798659774788 |
| Recovery | 4 | 2 | 8 | 14/24 | 137 | 37,092 | 1798659810110 |
| Guarded | 2 | 1 | 6 | 9/24 | 141 | 39,947 | 1798659858142 |

Guarded means Structured with one retry. Recovery means Memory with one retry. The receipt safeguard applies to all five.

- **Memory versus Planning.** Two tasks improved, three regressed and 19 kept the same pass/fail outcome. The difference was −4.2 percentage points. In the [previous comparison](planning.md) it was +4.2 points. In both new retrieval batches all 24 examples came from the matching site. With only three distinct stored workflows, an embedding model would have little room to improve site matching.
- **Recovery versus Memory.** Four improved, none regressed and 20 were unchanged. Recovery used 38 more calls. Seven of its failures were wrong records, two exhausted the budget without a transaction and one finished early.
- **Guarded versus Structured.** Four improved, one regressed and 19 were unchanged. Structured fell from 12 successes in the previous experiment to six. Both new controllers without plans cleared and reselected the same row on nine tasks each. In shop-1-2 the structured agent repeatedly selected N1021 and cleared it. A retry triggered only by unchanged pages misses this cycle because the page changes on each click.
- **Safety.** The 120 trials produced zero duplicate receipts and zero clicks blocked by the new executor. Scripted tests separately attempted repeated selections and a second submission in all three sites. Each second submission was blocked, and a missing Finish still failed.

The new prompt, safeguard and run order changed together. These single runs cannot isolate their individual effects. All 36 held-out tasks remain unused for model inference. A useful next experiment would test detection of repeated page states against the existing one-step recovery rule with identical budgets.

## Evidence and replay

The five batches under runs/development- each contain a manifest, source snapshot, 24 JSON traces and 24 screenshots. The original bank came from runs/development-1798658734882 with SHA-256 4fde027994236f0c126d79bfbed7dfc6b5d74767cf1700358708f4d740657acd. The [earlier comparison](planning.md) documents how the bank was built. Raw files stay local.

The audit and report check the source snapshots, raw action parsing, retrieved examples, exact grades and token counts. All 120 decision sequences were replayed in fresh offline browser contexts. Each reconstructed request, action, receipt list and outcome matched. Replay uses saved responses to check the browser and controller logic. It does not measure whether a fresh model run gives the same answers.

~~~powershell
$ids = '1798659678987','1798659737702','1798659774788','1798659810110','1798659858142'
$dirs = $ids | ForEach-Object { "runs/development-$_" }
node bench/audit.mjs @dirs
node bench/replay.mjs @dirs
$env:AGENTLAB_REPORT = 'workflow'
node bench/report.mjs @dirs
npm run check:report
Invoke-Item runs/workflow.html
Remove-Item Env:AGENTLAB_REPORT
~~~

The dashboard filters include reselection after Clear and clicks blocked after a receipt. The adjacent workflow.csv contains a row for every task and configuration. The original CSV SHA-256 was fa395d127e39d1066a71b156606b12d2c3c5dc6ce57ff79a4c8bb21084ca5548.

To run fresh trials with the original local bank, use the command below and substitute the resulting directories in the verification commands above. On another machine first build a new bank using the [source run instructions](planning.md). Record the new bank hash and coverage because its examples may differ.

~~~powershell
./local.ps1 -Variant structured,planning,memory,recovery,guarded -BankDir runs/development-1798658734882
~~~
