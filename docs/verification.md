# Checking the selection before submission

Verify completed 17 of the same 24 development tasks that Recovery attempted. Four tasks improved and one regressed. The other 19 kept their pass/fail outcome. That is a **12.5 percentage point** increase in one paired development comparison.

| Controller | Store | Studio | Reports | Correct | Wrong records | No commit | Early Finish | Calls | Tokens |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Recovery | 4/8 | 2/8 | 8/8 | 14/24 | 7 | 2 | 1 | 138 | 37,294 |
| Verify | 6/8 | 3/8 | 8/8 | 17/24 | 6 | 0 | 1 | 144 | 34,037 |

[Trial data](../results/verify.csv) · [Offline dashboard](../results/verify.html)

## Intervention

After a selection, the same local model sees the original goal, visible group and displayed rows in a fresh prompt. It chooses a group and row from the interface. The controller switches groups on a mismatch, selects a different row on disagreement and advances the review or confirmation control on agreement. The booking screen requires another check after review. The model still has to choose Finish after the receipt.

This replaces an ordinary action request on selection screens. The independent comparison excludes the plan, retrieved workflow and current selection. A pending corrective retry takes precedence. The available decisions change along with the prompt, so the experiment measures the combined controller design. The verifier sees no judge scores or expected IDs.

## What happened

There were 37 checks. Six changed the selected row, 31 advanced a control and none changed groups. Four reselections ended in success. The remaining two ended with incorrect bookings. Open these examples in the action traces.

| Task | Recovery | Verify | Observation |
|---|---|---|---|
| shop-1-1 | Wrong record | Success | Switched from N1001 ($590) to N1004 ($460) |
| shop-2-4 | Wrong record | Success | Replaced N1111 with N1113 |
| booking-1-1 | No commit | Success | Replaced S1300 with S1303 and completed review |
| booking-1-2 | Success | Wrong record | Replaced the correct S1320 with S1323 |
| booking-1-4 | Wrong record | Success | Replaced S1345 with S1346 |
| booking-2-1 | No commit | Wrong record | Submitted an incorrect booking |

Verify used six more calls and 3,257 fewer tokens overall. Recovery consumed 35,097 input and 2,197 output tokens. Verify consumed 31,581 input and 2,456 output tokens. All 48 browser replays matched the saved requests, decisions, receipts and grades.

## Scope and reproduction

Recovery ran first, then Verify. Each ran once per task with Qwen 2.5 3B, seed 42, temperature zero, eight calls including planning and the same [retrieval bank](workflow.md). The development failures motivated this intervention. Repeatability, performance on constrained goals and the separate primary memory question remain open. The model has yet to see the 36 held-out tasks.

The [reverse-order repeat](repeatability.md) reproduced the same outcomes on every task.

Use the [bank preparation steps](planning.md) to set $source. The recorded source directory ended in 1798658734882. The paired batches ended in 1798669105816 and 1798669156263. Use the newly printed directories if another batch starts concurrently.

~~~powershell
./local.ps1 -Variant recovery,verify -BankDir $source
$dirs = (Get-ChildItem runs -Directory -Filter 'development-*' | Sort-Object Name | Select-Object -Last 2).FullName
node bench/audit.mjs @dirs
node bench/replay.mjs @dirs
$env:AGENTLAB_REPORT = 'verify'
node bench/report.mjs @dirs
npm run check:report
Invoke-Item runs/verify.html
Remove-Item Env:AGENTLAB_REPORT
~~~
