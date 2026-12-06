<a href="https://ademark.dev">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/banner-dark.png">
    <img alt="ADEMark. Every ADE, measured. Test by test on one Mac, so you can pick the one that fits how you work." src=".github/readme/banner-light.png">
  </picture>
</a>

<p align="center">
  <a href="https://ademark.dev"><b>Results</b></a>
  &nbsp;·&nbsp;
  <a href="data/">Data</a>
  &nbsp;·&nbsp;
  <a href="GUIDE.md">Guide</a>
  &nbsp;·&nbsp;
  <a href="METHODOLOGY.md">Method</a>
  &nbsp;·&nbsp;
  <a href="FAIRNESS.md">Fairness</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/zqkra/ademark/releases/latest">Download</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/zqkra/ademark/issues/new?template=ade-request.yml">Request an ADE</a>
</p>

# ADEMark

ADEMark is an open benchmark of agentic development environments (ADEs), the desktop apps that run coding agents such as Claude Code. It measures 15 of them side by side on one Mac: how fast they start and answer, how much memory and CPU they use, how many tokens they send, how well they run several agents on one job, and what happens when something goes wrong. Every app is compared with a control, Claude Code alone in a terminal.

This is the second edition (v2). The first edition, published on 12 November 2026, stays online at [ademark.dev/v1](https://ademark.dev/v1/) and in [`data/v1`](data/v1).

## Results at a glance

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/overview-dark.png">
  <img alt="Every ranked test of v2 for 15 ADEs and the Bare CLI, with each app's place in v1. Pink marks first place in a test." src=".github/readme/overview-light.png">
</picture>

Each test is ranked on its own, so there is no overall winner.

- super.engineering comes first in 6 of the 12 ranked tests: cold start, relaunch, long thread, memory at rest, idle CPU and memory under load. Paseo leads 3: typing lag, hello tokens and real prompt tokens. Emdash, Orca and Diri lead one each.
- The terminal still launches first. The Bare CLI is ready 0.77 s after a cold start, and the apps need between 1.50 s and 11.5 s.
- With 5 idle threads, memory goes from 119 MB (super.engineering) to 2,397 MB (Emdash). The Bare CLI uses 873 MB.
- A "hi" sends between 19.5K tokens (Paseo) and 120.4K tokens (Paradev). The Bare CLI sends 72.7K, 39.5K of them in side calls that Claude Code makes on its own.
- 9 apps ran the orchestrated build with their own orchestration, and all 9 passed every hidden test. Cloudroom was done first, in 2.8 minutes. The Bare CLI did the job alone in 5.0 minutes on 1.48M tokens, fewer than any orchestrated run.
- Reliability is new in v2. No app resumed by itself after its agent was killed. super.engineering, MonoCode and Cloudroom carried on by themselves after a 30 s network cut.

Empty cells are tests an app did not finish or that the harness could not measure. The site gives the cause of each one.

### Orchestration

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/orchestration-dark.png">
  <img alt="Every model request of the orchestrated build, agent by agent, for 9 ADEs and the Bare CLI." src=".github/readme/orchestration-light.png">
</picture>

### Reliability

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/reliability-dark.png">
  <img alt="Follow-up delivery, chat locks, agent killed, network cut and memory growth, per ADE." src=".github/readme/reliability-light.png">
</picture>

Every chart, the Compare view and the full report are on [ademark.dev](https://ademark.dev).

## What v2 measured

Run `control-2026-12-03T22-39-59Z`, measured from 3 to 5 December 2026.

- 15 ADEs and one control, the Bare CLI (Claude Code 2.1.308 in Ghostty). The control runs every test and is never ranked.
- One Apple M5 Pro cloud Mac on macOS 26, provided by Revyl, in a macOS user made for the benchmark. Every ADE runs in local mode. v1 ran on a Mac mini M4, so v1 and v2 are compared by position only.
- Claude Opus 5.5 at high effort in every app.
- Track A, speed and weight: launch, new thread, first word, typing lag, long thread, memory and idle CPU. A replay server answers in place of the model.
- Track B, tokens: the first request of a "hi", what the ADE adds to it, one real prompt, and whether the repo's `AGENTS.md` reaches the agent.
- Track C, orchestration: one build (C1) where a lead agent splits 4 work items across workers and hidden tests grade the merge.
- Track C, reliability: follow-up delivery (C2), chat lock (C3), agent killed (C4), network cut (C5) and memory growth (A12). App restart (C6) did not run, because the step that reopens the thread is not calibrated yet.

Tested as shipped: we added no skills, plugins, MCP servers or instructions. We did set the model, the effort, full access inside the app's worktree and no automatic model routing. For Track C only, super.engineering has its experimental orchestration switched on and Paseo its agent tools, as their makers document. Cloud modes were not tested.

The field planned 17 ADEs. The Codex app is not measured, because it runs only OpenAI models and the GPT pass has not run. Conductor left the field in v1: since 4 November 2026 new users can no longer download it.

There is no overall winner. Each test is ranked on its own. Tie intervals are not published yet, so two ADEs with close medians may swap places. Gaps are labeled "did not finish" (the app could not complete the test) or "not measured" (our harness could not measure it).

## What changed from v1, and why

- **A new machine.** Revyl provided a cloud Mac for the benchmark. A machine of its own lets ADEMark run passes more often and with more repetitions.
- **Reliability tests.** C2 to C5 and A12 ran for the first time, on every ADE.
- **More orchestration.** C1 ran on 9 ADEs instead of 4, each started the way its makers document.
- **Fixes found during the pass.** Each fault in the harness was fixed, the rows it touched were set aside with a reason in [`bench/night/set-aside.ts`](bench/night/set-aside.ts), and the test ran again. Method changes are in issues [#87](https://github.com/zqkra/ademark/issues/87) to [#91](https://github.com/zqkra/ademark/issues/91) and dated in the [METHODOLOGY.md changelog](METHODOLOGY.md#changelog). One is still open: [#93](https://github.com/zqkra/ademark/issues/93), grading follow-ups for ADEs that work in a git worktree.

The site's Report has the full list, in plain words.

## Thanks

Thanks to Theo for the subscriptions and to Revyl for the cloud Mac. Theo builds T3 Code, which is measured here like every other app. Help of any kind buys no inclusion, position or change of result ([BUSINESS.md](BUSINESS.md) §3).

## Where the results are

- The site: [ademark.dev](https://ademark.dev). Its Data section links `results.json`, with medians, ranges and run counts.
- [`data/v2`](data/v2): one row per run of every test, with the app versions. Every number on the site can be rebuilt from it with `cd site && bun scripts/results.ts`. [`data/v1`](data/v1) holds the first edition. See [data/README.md](data/README.md).

Screen recordings, screenshots and network captures are not published, because they show the reference machine and its account.

## Run the harness

Get the code:

```sh
git clone https://github.com/zqkra/ademark.git ~/ADEMark
cd ~/ADEMark
```

Or download the ZIP of the [latest release](https://github.com/zqkra/ademark/releases/latest).

[GUIDE.md](GUIDE.md) is the full procedure: machine setup, measuring an ADE in the field, adding a new one, reading and sharing results. If you hand this repo to a coding agent, it reads [AGENTS.md](AGENTS.md).

A real run needs an Apple Silicon Mac and a dedicated macOS user named `ademark`. The harness refuses to measure in any other account. A dry run works anywhere.

```sh
bun bench/cli.ts run --ade <id> --tracks A --agent claude --dry-run   # any account, measures nothing
bash bench/native/build.sh                                            # the timing and memory helper
cd bench && bun test                                                  # the harness tests
bun bench/cli.ts doctor --agent claude                                # as ademark: checks the machine, changes nothing
bun bench/cli.ts run --ade <id> --tracks A --agent claude             # as ademark: the real run
```

`bun bench/cli.ts help` prints every command. The hidden tests of Track C are not in this repo, only their SHA-256 in `tasks/*/tests/SHA256`, so C1 cannot be graded from a clone. To share results from your Mac, use the [share-results form](https://github.com/zqkra/ademark/issues/new?template=share-results.yml) after the privacy check in GUIDE.md §8.

## Read in this order

1. [METHODOLOGY.md](METHODOLOGY.md): what is measured and why, test IDs, equal conditions, transparency.
2. [TESTS.md](TESTS.md): the exact procedure of every test.
3. [ADES.md](ADES.md): how each ADE is installed, reset, configured, driven and measured.
4. [TASKS.md](TASKS.md): every prompt word for word, the work items and the hidden tests.
5. [RUNBOOK.md](RUNBOOK.md): machine preparation and the run, step by step.
6. [FAIRNESS.md](FAIRNESS.md): objections and answers.
7. [BUSINESS.md](BUSINESS.md): funding by donations, and what money never buys.

Changes: [CHANGELOG.md](CHANGELOG.md).

## Layout

| Path | Contents |
|---|---|
| `arena/` | Ledger, the TypeScript repository every agent works in |
| `tasks/` | Prompts, task settings and the SHA-256 of each hidden test |
| `bench/` | The harness: sampler, timer, replay server, capture, fault injector, adapters, Control panel |
| `data/` | The published data: `data/v2` (current) and `data/v1` |
| `site/` | The ademark.dev site (Astro) |
| `brand/` | Mark, orb and app icons |
| `prices/` | The API price table used for dollar figures |
| `.github/` | Issue forms and the images of this README |
| `results/` | Gitignored. Raw rows of your own local runs |

## Request an ADE or report a number

[Request an ADE](https://github.com/zqkra/ademark/issues/new?template=ade-request.yml) and vote on requests with a thumbs up. If a number looks wrong, [open a wrong-number issue](https://github.com/zqkra/ademark/issues/new?template=wrong-number.yml). See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The code is licensed under Apache-2.0 ([LICENSE](LICENSE)). The published data is licensed under CC BY 4.0 ([LICENSE-DATA](LICENSE-DATA)). The ADEMark name and logo are not covered by either license.
