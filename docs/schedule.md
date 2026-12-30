# Held-out run order preview

The primary question remains whether **Memory improves on Planning**. Verify versus Recovery is exploratory. Structured and Guarded provide the two controls without planning. Loop tied Recovery in development and remains outside this schedule.

The schedule covers 36 distinct tasks, six controllers and two passes. Each pass shuffles the task blocks using a fixed seed. Within each domain, two groups of six tasks each rotate a shuffled list of controllers. Each controller appears twice in every position in each domain per pass. The second pass reverses the controller sequence on each task. The key combines task ID, controller and pass.

The four [development batches](repeatability.md) took 198.8 seconds of recorded trial time across 96 attempts. At that average, 432 trials would take about 15 minutes plus screenshots, startup and cleanup. Constrained tasks may take longer. Two passes let us reverse order at a manageable cost. Average paired differences within each task before summarizing the 36 tasks.

## Prepare locally

Use a structured development bank and a workflow-v3 development reference from the [runtime rehearsal](runtime.md). The original folders are shown below. Run from the project root.

~~~powershell
$bank = 'runs/development-1798658734882'
$reference = 'runs/development-1798670001239'
node bench/prepare.mjs $bank $reference --write
node bench/prepare.mjs $bank $reference --check
~~~

The first command rebuilds the bank in memory from successful development traces, compares it with the saved bank, and checks the reference model digest, configuration and source snapshots. It creates runs/evaluation-preview-v3.json once. The second command recomputes the preview and compares its bytes. It fails on changed inputs. The preview stores task IDs and hashes, controller order, settings, reference environment and source hashes. Keep the printed SHA-256 with the experiment notes.

## Remaining release checks

The preview describes a proposed experiment. Before executing it, verify the running environment against the manifest, enforce the browser deadline, isolate grading, test bank immutability and crash recovery, then lock the runner revision and archive the manifest. See the [study protocol](protocol.md).
