# AgentLab

Can a small local language model use past browser experiences to solve new tasks more reliably?

AgentLab runs Qwen in isolated Chrome sessions against a synthetic equipment store, studio booking form and operations dashboard. The browser cannot reach outside websites. A separate judge checks the saved record and whether the agent stopped.

**Development results.** Planning plus retrieval and one retry completed 14 of 24 tasks in the five-controller comparison. Planning alone completed 11, and adding retrieval without a retry completed 10. The clearest remaining failure was studio booking. The leading controller in that comparison completed only two of eight bookings. The 36 held-out tasks remain reserved for a separate model evaluation.

[Five-controller comparison and replay instructions](docs/workflow.md) · [Planning and memory results](docs/planning.md) · [Development review](docs/development.md) · [Research protocol](docs/protocol.md) · [Evaluation schedule](docs/schedule.md) · [Batch runner](docs/runner.md)

## Does a second look help?

**Verify solved 17 of 24 development tasks (70.8%) in both run orders.** Recovery solved 14 (58.3%) each time. [Compare the two runs per task](docs/repeatability.md). In one store order, the model caught a $590 choice and switched to a $460 laptop. In a studio booking, it replaced the correct slot with a worse one. Both runs used the same eight-call ceiling.

[See the paired results](docs/verification.md) · [Download the offline dashboard](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/verify.html) · [Inspect the 48 trials](results/verify.csv)

## Can the agent escape a loop?

In a follow-up experiment, the agent recognized a repeated booking page and submitted the wrong slot. Both controllers solved the same 14 of 24 development tasks. The loop controller spent 480 additional tokens across the batch. [Read the paired analysis](docs/loops.md) or [download the 48-trial dashboard](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/loop.html).

## Explore the 120 trials

![AgentLab results for five controllers across three browser environments](results/workflow.png)

[Download the offline dashboard](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/workflow.html) and open the saved HTML in your browser to compare action sequences. The **Memory changed success** filter shows the five tasks where retrieval changed the outcome. The [trial data](results/workflow.csv) includes model calls, token counts and failure types.

## Run locally

The tested setup uses Windows, PowerShell, Node 24, Chrome and an existing Ollama installation with qwen2.5:3b. No paid inference or API key is required. Install dependencies with npm ci. The scripts do not download a model or browser.

~~~powershell
npm ci
npm test
npm run check:ui
./local.ps1 -Variant reactive
./local.ps1 -Variant structured
~~~

Each local run starts a temporary Ollama server on 127.0.0.1 port 11687 and stops it on exit. Leave the port free. The browser runs headless in a clean offline context per trial. Run ./practice.ps1 for the separate single-task example.

## Inspect runs

Each development batch prints its folder under runs/. The manifest stores the model digest, environment, settings, task list and source hashes. Each task writes a JSON trace and a final screenshot when available. To compare the two most recent batches, run the following from the project root after both finish.

~~~powershell
$batches = Get-ChildItem runs -Directory -Filter 'development-*' | Sort-Object Name | Select-Object -Last 2
node bench/report.mjs $batches[0].FullName $batches[1].FullName
npm run check:report
Invoke-Item runs/comparison.html
~~~

The offline report shows both action sequences. Expand a task to see where the controller stalled. The scripted UI checks validate paths using a known answer. They never call the model and count separately from agent performance.

## Scope

See [the workflow experiment](docs/workflow.md) for five-way reproduction and auditing instructions. The development set contains 24 tasks across six domain-specific templates. The held-out set contains 36 tasks with additional constraints. All use familiar controls. Planning, text retrieval and one retry are implemented. A locked evaluation remains future work. No conclusions about improved learning or performance on real websites are warranted.
