# Changelog

## 2.0.0 (2026-12-06)

Second edition, run `control-2026-12-03T22-39-59Z`, measured from 3 to 5 December 2026.

- New reference machine: an Apple M5 Pro cloud Mac on macOS 26, provided by Revyl. v1 and v2 are compared by
  position only. Thanks to Theo for the subscriptions and to Revyl for the cloud Mac.
- 15 ADEs and the Bare CLI, every app updated and pinned before the run. Superset is now Paradev.
- Track C reliability runs for the first time on every ADE: follow-up delivery (C2), chat lock (C3), agent killed
  (C4), network cut (C5) and memory growth (A12). App restart (C6) is not calibrated yet.
- C1 runs on 9 ADEs, each with the start its makers document. All 9 pass every hidden test.
- Harness fixes found during the pass, each with an issue and a dated METHODOLOGY.md changelog entry: capture stalls
  invalidate timings (#88), A8 needs 20 echoed probes (#90), Track C checks the effort (#89), C2 and C3 captures no
  longer overlap (#87), and the Synara launch calibration (#91). Rows they touched are set aside in
  `bench/night/set-aside.ts` and were measured again. Open: #93, grading follow-ups in a git worktree.
- `data/v2` holds the v2 rows. `data/v1` and the v1 site, as deployed, stay published at `/v1`.
- The site shows a v1 column (places moved), a Reliability tab and a rewritten Report. The README, METHODOLOGY.md,
  FAIRNESS.md and BUSINESS.md say what changed and who helped.

## 1.0.1 (2026-11-12)

- v1 publishes 15 ADEs: Conductor left the field before publication. The docs and the release say so.
- The overview shows what each app is built with (Electron, Rust, Tauri).
- The site's Contributing section links GUIDE.md, AGENTS.md and the issue forms.
- `ademark-v1-data.zip` in the release holds `data/` and `results.json` alone.

## 1.0.0 (2026-11-12)

First public release.

- First results, run `control-2026-11-10T08-31-19Z`: 15 ADEs and the Bare CLI control on one Mac mini M4 with 16 GB, Claude Opus 5.5 at high effort.
- Conductor was measured but left the field before publication, because new users can no longer download it. Its rows are in `data/`.
- Track A (speed and weight), Track B (tokens) and test C1 (orchestrated build). C2 to C6 and the Codex app are not in v1.
- The harness in `bench/`, the Ledger arena in `arena/`, the prompts and hidden-test hashes in `tasks/`.
- The method, procedures and per-ADE setup in the root documents.
- The site at ademark.dev, and one row per run of every test in `data/`.
- Code under Apache-2.0, data under CC BY 4.0.
