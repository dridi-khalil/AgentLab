# AgentLab

Can a small local language model use past browser experiences to solve new tasks more reliably?

AgentLab runs Qwen in isolated Chrome sessions against a synthetic equipment store, studio booking form and operations dashboard. The browser cannot reach outside websites. A separate judge checks the saved record and whether the agent stopped.

**Development milestone.** Six controllers run locally. A structured controller with one retry completed 13 of 24 development tasks. Retrieval changed the planning result from 4 to 5 successes. These exploratory data do not establish that memory helps. The 36 held-out tasks have only undergone deterministic interface checks.

[Planning and memory results](docs/planning.md) · [Development review](docs/development.md) · [Research protocol](docs/protocol.md)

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

See [the controller comparison](docs/planning.md) for five-way reproduction and auditing instructions. The development set contains 24 tasks across six domain-specific templates. The held-out set contains 36 tasks with additional constraints. All use familiar controls. Planning, text retrieval and one retry are implemented. A locked evaluation remains future work. No conclusions about improved learning or performance on real websites are warranted.
