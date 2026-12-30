# AgentLab held-out evaluation

[Download the complete evidence ZIP](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/AgentLab-held-out-v1.zip) and open **runs/held-out-v1/index.html** after extraction. The dashboard links to all 432 final traces and screenshots. [Browse the trial table](trials.csv) directly on GitHub.

## Primary question

Does adding a retrieved development workflow help a planning agent? Memory completed 19/72 attempts (26.39%) and Planning completed 15/72 (20.83%). The paired difference was **+5.56 percentage points**. Across 36 distinct tasks, five improved, three regressed and 28 tied after averaging two passes per task.

Memory gained six bookings and two reports and lost four store orders across both passes. Omitting template 4 reversed the difference to −2.08 points. Omitting template 3 or 5 yielded +10.42 and +8.33 points respectively. These results are sensitive to which constraints the benchmark includes.

## Exploratory result

Verify completed 32/72 (44.44%), the highest rate among the six controllers. Recovery completed 24/72 (33.33%). Verify gained six tasks and lost two, with 28 ties. It selected the wrong record on 38 attempts, versus 27 for Recovery. It scored 18/24 in reports, 8/24 in bookings and 6/24 in the store. For each of the 36 tasks, Verify repeated its first-pass grade on the second pass. These are repeated runs of one small local model on familiar synthetic interfaces.

## Data and methods

There were 36 previously reserved goals, three sites, six controllers and two passes with reversed controller order for each goal. Only three constraint templates recur across sites. Each controller had the same maximum of eight calls, including planning and retries. Grade requires one correct receipt and explicit Finish. The batch recorded 107 successful trials and zero technical failures. Every attempt stays in the denominator. The overall 107/432 combines six different policies.

- [Manifest](manifest.json) contains the pinned revision, model digest, settings, fixtures and exact trial order.
- [Controller totals](controllers.csv) include successes by environment, calls, tokens and runtime.
- [Paired outcomes](paired.csv) include both passes for every comparison. A delta of one means the second controller gained both passes.
- [Contrasts](contrasts.csv) counts matched wins, losses, ties and leave-one-template-out estimates.
- [Repeatability](stability.csv) compares grades and pass/fail outcomes across passes.
- [Audit evidence](checksums.csv) includes hashes for each result and screenshot. [Deviations](deviations.json) records technical and capture issues.
- [Replay log](replay.json) records whether the stored decisions reproduce in a fresh offline browser. The replay uses the saved replies and makes zero new model calls.

## Explore the evidence

[All 432 attempts](trials.csv) · [Controller summary](controllers.csv) · [Full analysis](analysis.json) · [Runner summary](summary.json)

![Offline dashboard with the paired comparison and all six controllers](report.png)

## Verify the evidence

The [pinned runner](https://github.com/dridi-khalil/AgentLab/tree/5cc0c640558c954fb726e3a6f6f5a6699e9c8c99) produced 432 trials. All 432 matched on offline browser replay. The archive includes one final result, one progress checkpoint and one screenshot per trial, plus the candidate, development bank, source evidence, console log and audit tools.

Download the [archive](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/AgentLab-held-out-v1.zip) and [SHA-256 file](AgentLab-held-out-v1.zip.sha256) to the same directory. In PowerShell, check the bytes and unpack into a fresh folder.

~~~powershell
$zip = 'AgentLab-held-out-v1.zip'
$expected = (Get-Content "$zip.sha256" -Raw).Split(' ')[0]
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $expected) { throw 'Archive digest mismatch' }
Expand-Archive $zip -DestinationPath AgentLab-evidence
Set-Location AgentLab-evidence
Invoke-Item runs/held-out-v1/index.html
~~~

For a fresh audit, extract the archived code in that folder. The first two Node scripts below check saved grades and replay decisions using the stored responses. Replay uses the Chrome version in the manifest. Each script writes derived files, so keep the original ZIP.

~~~powershell
Expand-Archive runs/runner-revision.zip -DestinationPath .
npm ci
node runs/held-out-audit.mjs
node runs/held-out-replay.mjs
node runs/held-out-report.mjs
~~~

The [frozen protocol](../../docs/protocol.md) and [order preview](../../docs/schedule.md) describe the design before inference. The [manifest](manifest.json) records the final settings. The two passes repeat the same 36 tasks. Use the average within each task for comparisons.
