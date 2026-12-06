# ADEMark data

This folder holds the measurements behind every number on the site, and nothing else. There is one folder per
edition:

| Folder | Edition | Run | Machine |
|---|---|---|---|
| `data/v2` | v2, published 6 December 2026, the current site | `control-2026-12-03T22-39-59Z` | Apple M5 Pro cloud Mac from Revyl, macOS 26 |
| `data/v1` | v1, published 12 November 2026, archived at [ademark.dev/v1](https://ademark.dev/v1/) | `control-2026-11-10T08-31-19Z` | Mac mini M4, macOS 27 |

The two editions ran on different machines. Compare them by position, never value by value.

## Layout

Both editions use the same layout.

```
data/<edition>/summary.json              Medians of the run, one entry per app and test.
data/<edition>/runs/<run>/rows.jsonl     One line per measured repetition.
data/<edition>/runs/<run>/summary.json   Medians of that run folder, computed from its rows.
data/<edition>/runs/<run>/manifest.json  Run id, app and agent versions, model, effort, start and end time,
                                         test ids, machine model and macOS build.
data/<edition>/runs/<run>/requests.jsonl Only in the C1 runs: one line per model request
                                         (time, request id, previous request id, subagent flag, model, token usage).
data/<edition>/runs/<run>/c1.json        Only in the C1 runs: how the run ended and how long it took.
```

A run folder is a folder whose name starts with `control-`. v1 has 37 and v2 has 68, 10 of them C1 runs.

## How v2 picks its rows

A night measures each app in several folders: the measure itself (`-1`), top-ups for tests that were short of valid
runs (`-topup-<n>`), and the tokens, orchestration and reliability steps. The night's own `report.md` names, for each
app and test, the one folder whose rows count (`bench/control/topup.ts`, `mergeAttempts`). `data/v2/summary.json`
takes every test from that folder only, so repetitions from two attempts are never mixed. Its `folder` field names it.

Some rows were set aside after review because a fault in the harness touched them, for example a screen-capture stall
or a wrong calibration. Each one is listed with its reason and evidence in `bench/night/set-aside.ts`, and the test
was measured again. `summary.json` leaves set-aside rows out, the same way `rowsIn` in `bench/control/qa.ts` does.
`rows.jsonl` is published as recorded, so a set-aside row there still says `"valid": true`. Apply the set-aside list
when you compute anything from `rows.jsonl` yourself.

## Fields that need a note

- `A12/slope` (memory growth, MB per hour) carries `ci_lo` and `ci_hi`, the 95% interval, and `window_min`, the
  length of the window it was fitted on.
- `C3/locks` carries `probes`, the number of typing probes sent, and `lost`, the probes with no echo within 2 s. A
  lock is a run of lost probes.
- `C2/dropped` counts follow-ups whose text does not show up in any later request to the model. `C2/applied` counts
  follow-ups whose hidden test passes. The hidden tests can pass without the follow-up, so read `C2/dropped` first.
- C4 and C5 `survival` is 2 for pass (the task finished with no help), 1 for partial (it needed a manual continue)
  and 0 for fail. A valid C4 row with `"value": null` means the test does not apply: the app has no separate agent
  process to kill. `summary.json` gives that reason in its `reason` field.
- A9 (memory after quit) is published but not ranked while its process count is checked.

## What is not published

Screen recordings, screenshots, network captures, request bodies, logs and sample files are not published. They
could show the private screen and accounts of the machine owner. Free text that came from the machine was
removed from the rows, and file paths and notes were dropped. Numbers were copied as they were: token counts,
timings and memory values are the same as in the source.

## Rebuild the site numbers

Every number on the site can be rebuilt from this folder. You need [Bun](https://bun.sh).

```
cd site
bun scripts/results.ts          # writes src/data/results.json from data/v2/summary.json and the token rows
bun scripts/orchestration.ts    # writes src/data/orchestration.json from requests.jsonl and c1.json
```

Both scripts read `data/v2`. The output is byte for byte the file the site ships. The v1 archive at `site/public/v1`
is the v1 site as it was deployed, built from `data/v1`.

## License

CC BY 4.0. See `LICENSE-DATA` in the repository root.
