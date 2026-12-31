# Two decisions from AgentLab

[Watch the silent demo](https://github.com/dridi-khalil/AgentLab/raw/refs/heads/main/results/held-out-v1/demo.mp4) · [Open the trial data](../results/held-out-v1/trials.csv)

These examples illustrate opposite outcomes in the first pass. The video replays the model’s stored actions on synthetic pages. The agent had eight calls per attempt, including its initial plan. Memory supplied a short sequence of actions from a successful development task with the record identifiers removed.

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
