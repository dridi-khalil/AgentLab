# Planning, retrieval and recovery

## Development experiment

Qwen 2.5 3B ran five configurations on the same 24 development tasks, once per configuration. All 120 trials produced a trace and a screenshot. No held-out task was sent to the model. Exact completion requires one correct transaction followed by Finish.

| Configuration | Store | Booking | Reports | Completed | Model calls | Local run suffix |
|---|---:|---:|---:|---:|---:|---|
| Structured | 6 | 2 | 4 | 12/24 | 93 | 1798659261382 |
| Planning | 3 | 0 | 1 | 4/24 | 107 | 1798659134260 |
| Memory | 3 | 1 | 1 | 5/24 | 70 | 1798659180748 |
| Recovery | 5 | 2 | 4 | 11/24 | 126 | 1798659211321 |
| Guarded | 6 | 3 | 4 | 13/24 | 109 | 1798659312183 |

Run directories use the prefix runs/development-. The three domain columns each have eight tasks. Raw traces are local. Each batch records its model digest, settings, exact source files, requests, replies, token counts, actions, receipts and outcomes.

The primary development contrast was memory versus planning. **Two tasks improved, one regressed and 21 had the same pass/fail outcome.** This is weak evidence. Planning itself underperformed the structured controller. A plan can omit the key comparison. For instance, the planner described the target of shop-1-1 simply as “laptops”. The executor still saw the original goal and succeeded on that task. The omission alone does not explain the aggregate result.

The memory variant ended 18 tasks prematurely. Its low call count reflects early termination. Adding recovery to memory improved seven tasks and lost one. Adding the same rule to the structured controller improved one task and lost none. This last comparison was added after seeing initial planning results. It is exploratory.

## Implementation and limitations

- Structured sees the selected group, labeled options, selection controls and receipt history. It chooses a stage and a button in one response.
- Planning spends one of the eight allowed model calls to name a group, target and submission steps. The same plan accompanies every action.
- Memory adds one anonymized development workflow to the planner and action prompts. The source was the earlier structured run 1798658734882. Twelve successful paths yielded six goal families but only **three distinct action patterns**. Retrieval uses binary term frequency, smoothed inverse document frequency and cosine similarity. It excludes the current domain and template combination. It retrieves a workflow, not a numerical answer or a learned embedding.
- Recovery adds one corrective prompt after an unchanged page, a premature Finish or a proposed repeat confirmation. The rejected action consumes its call. A repeated invalid action can still fail. There is no access to judge feedback.
- Guarded applies that one retry to Structured without a plan or retrieval. It still recorded three duplicate transactions, five wrong records and three premature stops. It is not a transaction safety control.

The model digest begins 357c53fb659c. The read-only bank hash is 4fde027994236f0c126d79bfbed7dfc6b5d74767cf1700358708f4d740657acd. Each memory run checks the bank against its source before starting. The scorer verifies development outcomes during bank construction. Neither the expected record nor the scorer is available to the acting model.

Runs used a fixed order (planning, memory, recovery, structured, then guarded). The source bank, prompt design and evaluation tasks come from the same development pool. The two structured batches both scored 12/24 but their failure counts differed despite fixed sampling parameters. A one-task difference is not reliable evidence of improvement. This study has not established a benefit from persistent memory.

## Reproduce on the local machine

This earlier experiment used revision 1677de2. For the current controller and dashboard use the [workflow experiment](workflow.md).

Run the following from the repository root in PowerShell. A new source batch may produce different examples. The builder requires verified direct successful paths and refuses to overwrite an existing bank.

~~~powershell
./local.ps1 -Variant structured
$source = (Get-ChildItem runs -Directory -Filter 'development-*' | Sort-Object Name | Select-Object -Last 1).FullName
node bench/build-bank.mjs $source
./local.ps1 -Variant planning,memory,recovery,structured,guarded -BankDir $source
$dirs = (Get-ChildItem runs -Directory -Filter 'development-*' | Sort-Object Name | Select-Object -Last 5).FullName
node bench/audit.mjs @dirs
$env:AGENTLAB_REPORT = 'planning'
node bench/report.mjs @dirs
npm run check:report
Invoke-Item runs/planning.html
Remove-Item Env:AGENTLAB_REPORT
~~~

The audit checks each source snapshot and screenshot, model and data compatibility, retry counts and memory provenance in prompts. The report checks saved grades against the judge and reconciles token totals. Inspect the per-task traces before freezing anything.

## Follow-up at the time of this run

Test a common transaction rule across all arms that prevents a second submission after a receipt. Count prevented attempts as a separate safety outcome and keep early Finish visible. Verify repeated-run variability and lock the evaluation configuration before any held-out inference.
