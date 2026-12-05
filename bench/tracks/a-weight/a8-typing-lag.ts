// A8 Typing Lag: keystroke-to-pixel time while 5 agents stream (TESTS.md §2 A8).
import type { ResultRow } from "../../core/contracts.ts";
import type { TestRunner } from "../../run/registry.ts";
import { emptyReceipts, missingCalibration, receipt } from "../../run/kit.ts";
import { SMOKE, smokeCount } from "../../run/smoke.ts";
import { elapsedMs, invalidVariantRows, launchPid, openStreams, weightRows } from "./shared.ts";

const TEST = "A8";
const OUTPUTS = [
  { variant: "p50", unit: "ms" },
  { variant: "p95", unit: "ms" },
  { variant: "max", unit: "ms" },
  { variant: "missed", unit: "count" },
] as const;
const PROBES = 60;
const PROBE_INTERVAL_MS = 250;
// Nearest-rank p95 picks index ceil(0.95 * n) - 1 (bench/native/Sources/ademark-native/Stats.swift).
// Below n = ceil(1 / (1 - 0.95)) = 20, ceil(0.95 * n) equals n and p95 collapses to max with zero
// samples above it.
export const MIN_P95_PROBES = Math.ceil(1 / (1 - 0.95));

export function p95InvalidReason(echoed: number, requested: number): string | null {
  if (echoed === 0) return "no probes";
  if (requested >= MIN_P95_PROBES && echoed < MIN_P95_PROBES) {
    return `too few echoed probes for p95: ${echoed} of ${requested} (need ${MIN_P95_PROBES})`;
  }
  return null;
}

export const typingLag: TestRunner = {
  id: TEST,
  track: "A",
  repeats: () => 1,
  maxExtraRuns: 1,
  needsExtraRun: (rows) => rows.some((row) => !row.valid),
  runRep: async (ctx, rep): Promise<ResultRow[]> => {
    const started = ctx.instruments.now();
    const pid = launchPid(ctx);
    const frames = receipt(ctx, TEST, rep, "frames.json");
    const base = {
      testId: TEST,
      rep,
      server: ctx.options.server,
      receipts: { ...emptyReceipts(), frames: frames.rel },
      notes: "",
      durationMs: 0,
    };
    const region = ctx.adapter.calibration.activeComposerRect ?? ctx.adapter.calibration.composerRect;
    const missing = missingCalibration(ctx.adapter, ["composerRect", "newThread", "send"]);
    if (missing !== null || region === null) {
      return invalidVariantRows(ctx, base, OUTPUTS, missing ?? "not calibrated: composerRect");
    }

    await openStreams(ctx);
    const count = smokeCount(ctx, PROBES, SMOKE.a8Probes);
    const lag = await ctx.instruments.lag({
      pid,
      region,
      count,
      intervalMs: PROBE_INTERVAL_MS,
      frames: frames.abs,
      clear: ctx.adapter.calibration.clearKeys,
    });
    const durationMs = elapsedMs(started, ctx.instruments.now());
    const echoed = lag.samples_ms.length;
    const max = echoed === 0 ? null : Math.max(...lag.samples_ms);
    const p95Invalid = p95InvalidReason(echoed, count);
    return weightRows(ctx, { ...base, durationMs, notes: `${echoed} probes, ${lag.lost} lost` }, [
      { variant: "p50", value: lag.p50, unit: "ms" },
      { variant: "p95", value: lag.p95, unit: "ms", invalidReason: p95Invalid ?? undefined },
      { variant: "max", value: max, unit: "ms", invalidReason: max === null ? "no probes" : undefined },
      { variant: "missed", value: lag.lost, unit: "count" },
    ]);
  },
};
