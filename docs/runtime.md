# Development trial safeguards

The workflow-v3 driver keeps the same synthetic tasks, scoring rules and eight-call allowance as workflow-v2. Earlier browser replays remain readable. Keep the two versions separate in paired reports.

## Trial boundary

The driver passes the public ID, goal, screen and a retrieved example to the actor. The actor operates in a fresh offline context and returns its decisions, Finish flag and receipt IDs. The driver grades the trace after the actor returns. The actor never imports the task generator or scoring module. This separates the data passed to the model and controller within a trusted Node process. Process isolation for untrusted code would require a separate worker.

The model request uses the time left in the trial. An independent timer closes the context during a stalled browser operation. A context created after expiry closes immediately. A scoring check rejects late results. Capturing evidence has a three-second screenshot timeout outside the action budget. A timeout counts as a technical failure.

The coordinator validates the development bank against the saved successful traces and freezes every nested object. Each trial receives the selected example. The source remains local and the browser has no access to its path.

## Interrupted work

Each trial claims its own directory before acting. The driver writes progress through a temporary file and publishes the result by renaming a populated directory. An existing claim prevents a second execution. The audit reconciles completed results with exported traces.

After confirming worker exit, a coordinator can call journal(root,key).recover() to read a completed result or record an interrupted attempt as an error with its latest checkpoint. The recovery routine never clicks or invokes the model. Scores must retain these failures. The current development command starts a fresh batch for each invocation. A future held-out coordinator must bind claims to a single locked experiment and check the manifest before resuming.

## Checks

Run npm test to exercise delayed context creation, stalled calls, a child process exiting after a checkpoint, retained results and the actor boundary. The development rehearsal used Verify, the original structured bank and local offline Chrome. Audit and replay a complete batch before using it as the [preview reference](schedule.md).

## Recorded development rehearsal

Batch 1798670001239 completed 17 of 24 development tasks on Verify. The audit counted 141 calls, 31,130 input tokens, 2,420 generated tokens, 24 screenshots and zero duplicate receipts. All 24 browser replays matched. A separate offline Chrome test stalled page evaluation with an unresolved promise. The 1,200 ms test limit triggered cleanup and returned with zero open contexts after 1,219 ms.

The workflow-v3 preview SHA-256 was 2fddd275c5475bea35a4243049619c3501708bc6230bd19a9e1983583701ce60. The preview contains the proposed 432 trials. The original workflow-v2 results remain archived separately.
