# Can a single retry break a browser loop?

Both controllers solved the same 14 of 24 development tasks. The additional page history changed one failure from exhausting the call budget to an incorrect booking. Keep Recovery as the reference controller.

| Controller | Store | Studio | Dashboard | Calls | Input + output tokens |
|---|---:|---:|---:|---:|---:|
| Recovery | 4/8 | 2/8 | 8/8 | 138 | 37,294 |
| Loop | 4/8 | 2/8 | 8/8 | 141 | 37,774 |

[Trial CSV](../results/loop.csv) · [Offline action traces](../results/loop.html)

## What changed

Recovery already offered one retry after a stalled click or a rejected proposal. Loop shared that same allowance. It remembered each page's visible text, ordered buttons and last departure action within one trial. Returning to an identical state before a receipt triggered a reminder about the earlier action. The model retained all available buttons. A revisit can be intentional, so this heuristic can also interrupt a useful correction.

Both runs used the same local Qwen 2.5 3B model, retrieval bank, 24 development tasks and eight-call ceiling including planning. Recovery ran first. The audit and browser replay verified all 48 trials. No trial produced a duplicate receipt. All 36 held-out tasks remain reserved.

## Where the retry went

- **booking-1-1** repeatedly selected S1300 after review. The loop reminder fired after the second selection. The model reviewed it again, booked the wrong slot and finished on call eight.
- **booking-2-1** spent its retry on an early Finish and later repeated the selection until the call limit.
- The loop reminder fired once. Three other tasks triggered an early Finish retry only in the second batch. The model can vary even under fixed settings. The difference in total cost includes that variation.

The next development question is whether checking the requested group and row property before submission reduces wrong records. Eight of the ten Loop failures ended on an incorrect record. This pilot provides little evidence about other sites or repeated runs.

## Reproduce

Use the [bank construction instructions](planning.md) to obtain a structured source directory. Both arms must use the same bank. The recorded source suffix was 1798658734882. The paired run suffixes were 1798668796647 and 1798668843659. Fresh runs can differ.

~~~powershell
./local.ps1 -Variant recovery,loop -BankDir $source
$dirs = (Get-ChildItem runs -Directory -Filter 'development-*' | Sort-Object Name | Select-Object -Last 2).FullName
node bench/audit.mjs @dirs
node bench/replay.mjs @dirs
$env:AGENTLAB_REPORT = 'loop'
node bench/report.mjs @dirs
npm run check:report
Invoke-Item runs/loop.html
Remove-Item Env:AGENTLAB_REPORT
~~~
