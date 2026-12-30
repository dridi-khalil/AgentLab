# First development comparison

The original shop exercise produced four failures followed by one success. In all five trials the model first selected Birch, the cheapest qualifying laptop. It then struggled to stop. The successful prompt explicitly mapped one cart item to Finish. That rule is specific to the exercise. The practice run is excluded from this benchmark and provides no evidence of learning.

## Two controllers, same 24 tasks

| Controller | Equipment | Studio | Operations | Exact completion |
| --- | ---: | ---: | ---: | ---: |
| Reactive | 0/8 | 0/8 | 0/8 | 0/24 |
| Structured | 6/8 | 2/8 | 4/8 | 12/24 |

The reactive controller exhausted its eight actions without committing on all 24 tasks. In shop-1-1 it repeatedly changed its selection. The structured controller chose Berlin, added N1004, placed the order and finished. The structured run had six premature stops, four wrong records and two duplicate transactions. A duplicate is a failure even when the record is correct.

The structured controller adds labeled rows, explicit state, a stage field and instructions about progressing through the page. It was developed after inspecting the first run. These measurements describe two development runs on the same examples. They cannot isolate the effect of an individual prompt change, measure statistical reliability, or establish a benefit from memory. No held-out inference was performed.

## Local evidence

- Reactive batch — runs/development-1798658648503
- Structured batch — runs/development-1798658734882
- UI validation — runs/ui-1798658592323
- Local model — qwen2.5:3b, digest 357c53fb659c5076de1d65ccb0b397446227b71a42be9d1603d46168015c9e4b

The first batch used the original single-controller driver. Its source snapshot is preserved in that batch directory. The second driver added variant selection. Each manifest identifies the exact files used at execution. Run folders are local and excluded from Git.

## Next investigation

Before evaluating memory, test planning against the structured controller. Prioritize the difference between choosing a row and completing a transaction. Use the booking trace booking-1-4 to reproduce the double submission. Preserve premature stops and duplicate submissions as separate outcomes. If adding a deterministic transaction guard, apply it equally to all comparison arms and label it explicitly.
