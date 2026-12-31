# Two decisions from AgentLab

[Watch the narrated demo (49 seconds)](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/demo-narrated.mp4) · [English captions](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/demo-narrated.vtt) · [Silent version](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/demo.mp4) · [Open the trial data](../results/held-out-v1/trials.csv)

These examples illustrate opposite outcomes in the first pass. The video replays the model’s stored actions on synthetic pages. The agent had eight calls per attempt, including its initial plan. Memory supplied a short sequence of actions from a successful development task with the record identifiers removed.

## Narration transcript

Daniel is an AI voice generated with ElevenLabs. To use the captions locally, save the MP4 and WebVTT together and load the VTT as a subtitle track in your video player.

**00:00**  Can an AI agent learn from a past success?

**00:04**  First, a studio booking. The planner clicks Finish before it even picks a day. No booking, no receipt.

**00:11**  Now we give it an example from a previous task. This time, it selects Monday, reviews the one o’clock slot, and books it. The receipt confirms it got the right hour.

**00:21**  Next, a laptop order. The planner finds the cheapest option within the memory limit, places the order, and finishes.

**00:29**  With the example, the agent finds the same laptop. Then it clicks Add six times. It runs out of calls without placing the order.

**00:38**  Across the full evaluation, memory raised completions from fifteen to nineteen out of seventy-two attempts. The gains depended on the task.

## Booking a studio

Find the longest Monday slot starting at or before 13:00. The 90-minute slot starts at 17:00, so it misses the cutoff. The 60-minute slot at 13:00 qualifies.

- **Planning** chose Finish immediately. The studio issued no receipt.
- **Memory** chose Monday, selected S1482, reviewed the slot, booked it and chose Finish. The judge accepted the single matching receipt.

Look for **booking-4-1** in the dashboard. The retrieved example suggested reviewing the selection before booking.

## Ordering a laptop

Choose the cheapest laptop in Paris with at most 16 GB of memory. N1290 costs $460 and has 16 GB.

- **Planning** opened Paris, added N1290, placed the order and chose Finish. The receipt matched.
- **Memory** opened Paris and clicked Add N1290 six times. It reached the eight-call ceiling before placing the order. The judge recorded no commitment.

Look for **shop-5-4**. The retrieved example included Place order. The model still repeated Add. This trace shows where the controller stalled. It cannot explain why the model chose that action.

## Across all tasks

Memory completed 19 of 72 attempts and Planning completed 15. The [paired analysis](../results/held-out-v1/README.md) explains the differences across sites and constraint families.

To inspect either example, extract the [evidence ZIP](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/AgentLab-held-out-v1.zip), open runs/held-out-v1/index.html and expand the matching ID for pass 1. Each row links to the original responses and final screenshot.
