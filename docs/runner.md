# Running a reviewed batch

Start from the project root with the [preview and development bank](schedule.md). The runner expects the original local source traces. A fresh clone needs its own development evidence and preview. Run npm test first.

## Development rehearsal

~~~powershell
node bench/runner.mjs --rehearse $bank $reference
~~~

This uses one development fixture across all six controllers in offline Chrome. Scripted replies deliberately choose Finish early. An independent Node judge should grade all six as premature-finish with zero technical errors. Each rehearsal has a separate folder under runs. The script makes no language model calls.

## Review before inference

~~~powershell
node bench/runner.mjs --inspect $bank $reference
./local.ps1 -Mode preflight -BankDir $bank -Reference $reference
~~~

Inspection requires a clean checkout. It saves a candidate under runs with its SHA-256 in the filename. Preflight checks the live model digest, Chrome version and Node version against the development reference. Compare both printed candidate digests. The preview hash and candidate digest differ because the candidate includes the runner revision and additional code hashes. Keep a separate copy of the candidate and its digest with the reviewed protocol.

## Execution after approval

The following commands require the reviewed candidate SHA-256 in $digest. Choose start for a new experiment and resume only after inspecting an interruption. Each command uses the local Ollama server started by local.ps1.

~~~powershell
./local.ps1 -Mode start -BankDir $bank -Reference $reference -Digest $digest
~~~

~~~powershell
./local.ps1 -Mode resume -BankDir $bank -Reference $reference -Digest $digest
~~~

The runner reserves runs/held-out-v1. One local coordinator holds the operating system pipe during execution. Every start and resume validates the preview, revision, bank and environment. A second start fails. Resume checks the archived manifest and the prefix of claimed trial keys. Keep the runs directory intact. The lock coordinates processes on one machine.

The runner skips completed trials and retains abandoned claims as technical errors. Every interruption counts in the denominator. Three consecutive technical errors halt new claims. Inspect the saved evidence and document any deviation before explicitly resuming. After completion the runner rebuilds summary.json from the journals. Compare controllers using the [paired analysis rules](protocol.md).

## Data boundary

The actor receives the public screen, goal, ID and optional retrieved example. A separate judge process receives the ID, completion flag and receipt IDs after the actor returns. The coordinator checks that memory came from development successes, freezes it recursively and checks the source file again at completion. All traces and screenshots stay under the ignored runs directory.
