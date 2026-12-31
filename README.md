# AgentLab

Can a small local language model use past browser experiences to solve new tasks more reliably?

AgentLab runs Qwen in isolated Chrome sessions against a synthetic equipment store, studio booking form and operations dashboard. The browser cannot reach outside websites. A separate judge checks the saved record and whether the agent stopped.

**Retrieval helped with studio bookings and hurt store orders.** In the held-out evaluation, a local Qwen 2.5 3B planner completed 19 of 72 attempts (26.4%) with a retrieved workflow and 15 of 72 (20.8%) without one. Memory gained six bookings and two reports but lost four store orders, for a net gain of **5.56 percentage points**.

[Download the complete experiment](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/AgentLab-held-out-v1.zip) · [Browse the 432 trials](results/held-out-v1/trials.csv) · [Read the paired analysis](results/held-out-v1/README.md) · [Inspect the runner](bench/runner.mjs)

## Watch two decisions

[Watch the narrated demo (49 seconds)](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/demo-narrated.mp4) · [English captions](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/demo-narrated.vtt) · [Silent version](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/demo.mp4) · [Transcript and task IDs](docs/demo.md)

The agent uses a retrieved workflow to book the right studio slot. On a second task, it finds the right laptop and clicks Add six times without placing the order. The demo replays four first-pass attempts in the original offline interfaces. Daniel’s AI narration was generated with ElevenLabs.

## Verify the published results

From a fresh clone, run the following with Node 24. It takes only a few seconds and works offline without a language model.

~~~powershell
node bench/check-evidence.mjs
~~~

This checks the ZIP and manifest digests, recreates the schedule, and reconciles all 432 trial rows with the saved replay flags and completion counts. For full [offline browser replay](results/held-out-v1/README.md#verify-the-evidence), use the archived source and saved responses.

## Held-out results

We ran six controllers on 36 new tasks, twice each. Each task combined a constraint with an objective, such as finding the earliest studio slot lasting at least 45 minutes. The second pass reversed controller order. Success required one correct receipt followed by an explicit Finish.

| Controller | Completed | Rate | Store / 24 | Studio / 24 | Reports / 24 | Wrong record |
|---|---:|---:|---:|---:|---:|---:|
| Verify | 32/72 | 44.4% | 6 | 8 | 18 | 38 |
| Recovery | 24/72 | 33.3% | 4 | 9 | 11 | 27 |
| Memory | 19/72 | 26.4% | 1 | 6 | 12 | 20 |
| Planning | 15/72 | 20.8% | 5 | 0 | 10 | 29 |
| Guarded | 10/72 | 13.9% | 2 | 2 | 6 | 17 |
| Structured | 7/72 | 9.7% | 2 | 1 | 4 | 11 |

**Planning versus Memory** was the primary comparison. Averaging the two passes within each task gave Memory five wins, three losses and 28 ties. When we excluded the task family that maximizes one property subject to a cap on another, Memory fell 2.08 points behind Planning. The advantage depends on the mix of tasks. [See the sensitivity analysis](results/held-out-v1/contrasts.csv).

**Verify** had the highest completion rate in the exploratory comparison. It checked the group and row before submission. It also submitted 38 wrong records, compared with 27 for Recovery. The [failure breakdown](results/held-out-v1/controllers.csv) shows why completion and wrong submissions deserve separate attention.

![Held-out dashboard showing the primary comparison and results by controller](results/held-out-v1/report.png)

All 432 trials finished with zero technical errors. All 432 browser replays matched the saved decisions and grades. To explore them, extract the [evidence ZIP](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/AgentLab-held-out-v1.zip) and open **runs/held-out-v1/index.html**. Filter by site, controller or outcome and expand a trial to see its actions, saved model responses and screenshot. The archive includes the pinned runner, retrieval bank, scoring evidence and replay scripts.

[Pre-run study protocol](docs/protocol.md) · [Experiment manifest](results/held-out-v1/manifest.json) · [Runner instructions](docs/runner.md) · [Replay and checksum instructions](results/held-out-v1/README.md)

## Development experiments

The 24 development tasks used simpler goals. They informed controller design and supplied the successful examples for retrieval. The held-out evaluation used 36 different goals with constraints on the same sites.

[Early browser trials](docs/development.md) · [Planning and retrieval](docs/planning.md) · [Controller comparison](docs/workflow.md) · [Runtime checks](docs/runtime.md)

## Does a second look help?

**Verify solved 17 of 24 development tasks (70.8%) in both run orders.** Recovery solved 14 (58.3%) each time. [Compare the two runs per task](docs/repeatability.md). In one store order, the model caught a $590 choice and switched to a $460 laptop. In a studio booking, it replaced the correct slot with a worse one. Both runs used the same eight-call ceiling.

[See the paired results](docs/verification.md) · [Download the offline dashboard](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/verify.html) · [Inspect the 48 trials](results/verify.csv)

## Can the agent escape a loop?

In a follow-up experiment, the agent recognized a repeated booking page and submitted the wrong slot. Both controllers solved the same 14 of 24 development tasks. The loop controller spent 480 additional tokens across the batch. [Read the paired analysis](docs/loops.md) or [download the 48-trial dashboard](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/loop.html).

## Explore the 120 development trials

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

This evaluation used one local model, three synthetic sites and three constraint patterns. The two passes repeated the same 36 tasks. They measure consistency within those tasks. Performance on unfamiliar interfaces and real transactions remains an open question. Now that the goals and traces are public, future controller changes need a fresh evaluation set.
