# Does the gain survive reversing the order?

**Yes, on these 24 development tasks.** Both comparisons produced the same four wins and one loss for Verify. It solved 17 tasks against Recovery’s 14, a gain of 12.5 percentage points. All 24 task grades matched across repeats for each controller. The same booking regression persisted on booking-1-2.

[Per-task CSV](../results/repeat.csv) · [Controller design and examples](verification.md)

| Pair | Run position | Controller | Successes | Calls | Input tokens | Output tokens |
|---|---|---|---:|---:|---:|---:|
| 1 | First | Recovery | 14/24 | 138 | 35,097 | 2,197 |
| 1 | Second | Verify | 17/24 | 144 | 31,581 | 2,456 |
| 2 | First | Verify | 17/24 | 141 | 31,130 | 2,420 |
| 2 | Second | Recovery | 14/24 | 141 | 35,548 | 2,233 |

Over two passes Verify used **10.0% fewer tokens** (67,587 versus 75,075) and six more model calls. The 96 trials represent 24 distinct tasks. A task contributes the mean of its two paired success differences. The store gained two successes, booking gained one and reports stayed at eight of eight in each pair.

## Why the traces differ

Each controller repeated the exact sequence of raw model replies on 21 tasks and the same executed browser clicks on all 24. On shop-1-1, booking-1-3 and booking-2-2 the second controller in each pair attempted Finish before clicking a group. Recovery blocked the premature action in both variants. The extra retry cost 487 tokens across those three tasks in each pair.

The first action requests were identical across repeats within each controller. The first action replies matched across controllers in the same batch position. The order coincided with these differences. Two fixed-seed passes cannot isolate the cause. For future comparisons, balance run order and record rejected actions as well as clicks.

## Reproduction

Use the [same source bank](verification.md) for both passes. Keep the same task order within each batch. The original four directory suffixes were 1798669105816, 1798669156263, 1798669346549 and 1798669402951. All four batches passed the audit and offline browser replay. The 36 held-out tasks remain reserved.

~~~powershell
./local.ps1 -Variant recovery,verify -BankDir $source
./local.ps1 -Variant verify,recovery -BankDir $source
$dirs = (Get-ChildItem runs -Directory -Filter 'development-*' | Sort-Object Name | Select-Object -Last 4).FullName
node bench/audit.mjs $dirs[0] $dirs[1]
node bench/audit.mjs $dirs[2] $dirs[3]
node bench/replay.mjs @dirs
node bench/repeat.mjs @dirs
~~~

The comparison checks chronological order, development IDs, recorded grades, model digest, bank, environment, budgets and source hashes. In the CSV, each delta is Verify success minus Recovery success. A one in a same-actions column requires matching proposed actions and rejection reasons. The same-replies columns compare raw response strings, including the plan. Tokens combine input and output.
