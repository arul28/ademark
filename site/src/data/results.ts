// Edition 2 (v2): run control-2026-12-03T22-39-59Z, measured from 3 to 5 December 2026 on an Apple M5 Pro cloud Mac
// that Revyl provided. Edition 1 (run control-2026-11-10T08-31-19Z, Mac mini M4) is archived at /v1 and in data/v1.
// Numbers come only from results.json (scripts/results.ts) and orchestration.json (scripts/orchestration.ts).
// This file adds names, families, chart titles and the reason for every missing number. Nothing here is a measurement.

import raw from "./results.json";
import type { Unit } from "./format";

export const PASS = {
  edition: "v2",
  run: raw.run,
  dates: "measured 3 to 5 December 2026",
  published: "6 December 2026",
  machine: "Apple M5 Pro cloud Mac from Revyl, macOS 26",
  model: "Claude Opus 5.5, effort high",
};

// The overview position of each app in edition 1 (12 November 2026), by the same rule as today's table. Ranks can be
// compared between editions; raw times cannot, because v1 ran on a Mac mini M4 and v2 on an Apple M5 Pro.
// Apps not listed had fewer than 9 measured tests in v1 and no position.
export const V1_POSITION: Record<string, number> = {
  "super-engineering": 1, zeron: 2, paseo: 3, diri: 4, t3code: 5, emdash: 6, monocode: 7, synara: 8, bb: 9, orca: 10, traycer: 11,
};

export type Family = "control" | "sdk" | "pty" | "native" | "own" | "first";

export interface App {
  id: string;
  name: string;
  mark: string | null;
  family: Family;
  /** What the app is built with (ADES.md): Rust (GPUI), Tauri, Electron, or the terminal for the control. */
  stack: string;
  version: string;
}

export const BARE = "bare-cli";

export const APPS: App[] = [
  { id: "bare-cli", name: "Bare CLI", mark: null, family: "control", stack: "Terminal", version: "Claude Code 2.1.308 in Ghostty 1.4.0" },
  { id: "bb", name: "bb", mark: "/marks/bb.svg", family: "sdk", stack: "Electron", version: "0.51.0" },
  { id: "capy", name: "Capy", mark: "/marks/capy.svg", family: "own", stack: "Electron", version: "0.10.0" },
  { id: "claude-desktop", name: "Claude desktop", mark: "/marks/claude.svg", family: "first", stack: "Electron", version: "18.19841.1" },
  { id: "cloudroom", name: "Cloudroom", mark: "/marks/cloudroom.png", family: "sdk", stack: "Electron", version: "185.0.0, and 187.0.0 for C1 and reliability" },
  { id: "diri", name: "Diri", mark: "/marks/diri.png", family: "native", stack: "Rust", version: "0.11.6" },
  { id: "emdash", name: "Emdash", mark: "/marks/emdash.svg", family: "pty", stack: "Electron", version: "1.2.14" },
  { id: "monocode", name: "MonoCode", mark: "/marks/monocode.png", family: "native", stack: "Tauri", version: "0.16.0" },
  { id: "orca", name: "Orca", mark: "/marks/orca.svg", family: "pty", stack: "Electron", version: "1.4.287" },
  { id: "paseo", name: "Paseo", mark: "/marks/paseo.svg", family: "sdk", stack: "Electron", version: "0.19.1" },
  { id: "super-engineering", name: "super.engineering", mark: "/marks/super-engineering.png", family: "native", stack: "Rust", version: "build 5357c018" },
  { id: "superset", name: "Paradev", mark: "/marks/superset.png", family: "pty", stack: "Electron", version: "2.0.14, formerly Superset" },
  { id: "synara", name: "Synara", mark: "/marks/synara.svg", family: "sdk", stack: "Electron", version: "1.7.5" },
  { id: "t3code", name: "T3 Code", mark: "/marks/t3code.svg", family: "sdk", stack: "Electron", version: "0.1.13 beta" },
  { id: "traycer", name: "Traycer", mark: "/marks/traycer.svg", family: "sdk", stack: "Electron", version: "1.5.4" },
  { id: "zeron", name: "Zeron", mark: "/marks/zeron.png", family: "native", stack: "Rust", version: "0.3.24" },
];

export const ADES = APPS.filter((a) => a.id !== BARE);
export const app = (id: string) => APPS.find((a) => a.id === id)!;

export const FAMILIES: { id: string; label: string }[] = [
  { id: "all", label: "All" },
  { id: "sdk", label: `Electron, SDK (${ADES.filter((a) => a.family === "sdk").length})` },
  { id: "pty", label: `Electron, terminal (${ADES.filter((a) => a.family === "pty").length})` },
  { id: "native", label: `Native (${ADES.filter((a) => a.family === "native").length})` },
];

export const FAMILY_NAME: Record<Family, string> = {
  control: "Control",
  sdk: "Electron, SDK",
  pty: "Electron, terminal",
  native: "Native",
  own: "Own agent",
  first: "First-party",
};

// Every number the site leaves out, and why. Two labels, never mixed (owner, 12 Nov 2026):
// "did not finish" is a result about the app, "not measured" is about our harness.
// Both stay out of every rank.
export type GapKind = "dnf" | "nm";
export interface Gap {
  kind: GapKind;
  why: string;
}

const TRACK_A = ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11"];
const TRACK_B = ["B1", "B2", "B3", "B4"];
const NO_REPLAY = ["A3", "A4", "A7", "A8", "A10", "A11"];

const nm = (why: string): Gap => ({ kind: "nm", why });
const dnf = (why: string): Gap => ({ kind: "dnf", why });
const each = (tests: string[], gap: Gap) => Object.fromEntries(tests.map((t) => [t, gap]));

const REPLAY_GAP =
  nm("it talks only to its maker's cloud, so our local replay server cannot answer it");
const SERVER_AGENT = nm("its agent runs on its maker's servers, so no request leaves the Mac for us to count or cut");
const WORKTREE = nm(
  "it made its change in a git worktree, and our grader read only the main checkout (issue #93). Its message delivery is still counted",
);
const NO_PROCESS = nm("it runs the agent inside the app, so there is no separate agent process to kill");
const C6_GAP = nm("our step that reopens the thread after the restart is not calibrated yet, for any app");

const GAPS: Record<string, Record<string, Gap>> = {
  cloudroom: {
    ...each(["A1", "A2"], nm("our harness read the composer in the wrong place on 185.0.0, and the re-run was refused because the app had updated itself to 187.0.0")),
    A3: nm("the new thread did not show within our 30 s limit on 185.0.0, and the re-run was refused because the app had updated itself to 187.0.0"),
  },
  superset: {
    A2: nm("its terminal helper (pty-daemon) keeps running after a quit, and our quit check counts it as the app still running"),
    "C2/applied": WORKTREE,
    C4: NO_PROCESS,
  },
  orca: {
    A3: nm("its new-thread shortcut opens a shell tab, which our probe cannot time"),
  },
  capy: {
    ...each(NO_REPLAY, REPLAY_GAP),
    ...each(TRACK_B, SERVER_AGENT),
    ...each(["C2", "C5"], SERVER_AGENT),
    C3: nm("our typing probe got no answer from its composer during the run"),
    C4: NO_PROCESS,
  },
  "claude-desktop": each(NO_REPLAY, REPLAY_GAP),
  diri: {
    ...each(["A5", "A7"], nm("it starts its agents detached, so we cannot yet tell them from other Claude processes")),
    "C2/applied": WORKTREE,
  },
  t3code: { "C2/applied": WORKTREE, C4: NO_PROCESS },
  bb: { C4: NO_PROCESS },
};
for (const a of ["bare-cli", "bb", "capy", "claude-desktop", "cloudroom", "diri", "emdash", "monocode", "orca", "paseo", "super-engineering", "superset", "synara", "t3code", "traycer", "zeron"]) {
  GAPS[a] = { ...(GAPS[a] ?? {}), C6: C6_GAP };
}

const TEST_NAME: Record<string, string> = {
  A1: "cold start",
  A2: "relaunch",
  A3: "new thread",
  A4: "first word",
  A5: "memory at rest",
  A6: "idle CPU",
  A7: "memory under load",
  A8: "typing lag",
  A9: "memory after quit",
  A10: "memory per thread",
  A11: "long thread",
  B1: "hello tokens",
  B2: "request anatomy",
  B3: "real prompt tokens",
  B4: "repo rules",
  "B4/obeyed": "whether it obeyed the repo rules",
  C1: "the orchestrated build",
  C2: "message delivery",
  "C2/applied": "whether its follow-up messages were applied",
  C3: "chat lock",
  C4: "agent killed",
  C5: "network cut",
  C6: "app restart",
};

/** Every gap of one app, grouped by cause, with the tests in plain words. App restart (C6) is left out: it is the
 * same gap for every app, and the Report states it once. */
export function gapsOf(appId: string) {
  const groups = new Map<Gap, string[]>();
  for (const [test, g] of Object.entries(GAPS[appId] ?? {})) {
    if (test !== "C6") groups.set(g, [...(groups.get(g) ?? []), test]);
  }
  return [...groups.entries()].map(([g, list]) => {
    const all = (track: string[]) => track.every((t) => list.includes(t));
    const words = all(TRACK_A) && all(TRACK_B)
      ? ["every speed, weight and token test"]
      : all(TRACK_A)
        ? ["every speed and weight test"]
        : all(TRACK_B)
          ? ["every token test", ...list.filter((t) => !TRACK_B.includes(t)).map((t) => TEST_NAME[t])]
          : list.map((t) => TEST_NAME[t]);
    const text = words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0];
    return { kind: g.kind, tests: text.charAt(0).toUpperCase() + text.slice(1), why: g.why.charAt(0).toUpperCase() + g.why.slice(1) };
  });
}

/** The gap of a whole test ("A1") or of one value ("B4/obeyed"). */
export function gap(appId: string, test: string): Gap | null {
  return GAPS[appId]?.[test] ?? null;
}

export interface Stat {
  m: number;
  lo: number;
  hi: number;
  n: number;
}

const tests = raw.apps as Record<string, { version: string; tests: Record<string, Partial<Stat> & { why?: string }> }>;

/** A published value, or null when the cell is missing or has a gap. */
export function stat(appId: string, key: string): Stat | null {
  if (gap(appId, key.split("/")[0]) || gap(appId, key)) return null;
  const t = tests[appId]?.tests[key];
  return t && typeof t.m === "number" ? (t as Stat) : null;
}

export type Category = "speed" | "weight" | "tokens";

export interface Metric {
  test: string;
  key: string;
  name: string;
  short: string;
  unit: Unit;
  category: Category;
  /** Shown under the name in the grid and in Compare. */
  what: string;
}

export const METRICS: Metric[] = [
  { test: "A1", key: "A1/cold", name: "Cold Start", short: "Cold start", unit: "s", category: "speed", what: "launch to typing" },
  { test: "A2", key: "A2/relaunch", name: "Relaunch", short: "Relaunch", unit: "s", category: "speed", what: "after a normal quit" },
  { test: "A3", key: "A3/default-mode", name: "Thread Open", short: "New thread", unit: "ms", category: "speed", what: "to typing" },
  { test: "A4", key: "A4/total", name: "First Word", short: "First word", unit: "ms", category: "speed", what: "Enter to first word" },
  { test: "A8", key: "A8/p95", name: "Typing Lag", short: "Typing lag", unit: "ms", category: "speed", what: "p95, 5 agents streaming" },
  { test: "A11", key: "A11/open", name: "Long Thread", short: "Long thread", unit: "ms", category: "speed", what: "open 2,000 messages" },
  { test: "A5", key: "A5/total", name: "Weigh-in", short: "At rest", unit: "MB", category: "weight", what: "5 idle threads" },
  { test: "A6", key: "A6/front", name: "Idle Burn", short: "Idle CPU", unit: "%", category: "weight", what: "window in front" },
  { test: "A7", key: "A7/total-p95", name: "Fight Weight", short: "Under load", unit: "MB", category: "weight", what: "p95, 5 agents streaming" },
  { test: "A10", key: "A10/mb-per-thread", name: "Scale", short: "Per thread", unit: "MB", category: "weight", what: "each thread from 5 to 20" },
  { test: "B1", key: "B1/total", name: "Hello Tax", short: "Hello", unit: "tokens", category: "tokens", what: "tokens sent for \"hi\"" },
  { test: "B3", key: "B3/total", name: "Real Prompt Tax", short: "Real prompt", unit: "tokens", category: "tokens", what: "one read-only question" },
];

export const metric = (test: string) => METRICS.find((m) => m.test === test)!;

export interface Row {
  app: App;
  stat: Stat;
  rank: number;
}

/** ADEs with a value for this key, best first. Equal medians share a rank. The Bare CLI is never ranked. */
export function ranked(key: string): Row[] {
  const rows = ADES.map((a) => ({ app: a, stat: stat(a.id, key) }))
    .filter((r): r is { app: App; stat: Stat } => r.stat !== null)
    .sort((x, y) => x.stat.m - y.stat.m || x.app.name.localeCompare(y.app.name));
  return rows.map((r, i) => ({
    ...r,
    rank: rows.findIndex((o) => o.stat.m === r.stat.m) + 1 || i + 1,
  }));
}

/** ADEs left out of a test, with the reason. ADEs never run on C1 are not listed here. */
export function missing(test: string): { app: App; gap: Gap }[] {
  return ADES.flatMap((a) => {
    const g = gap(a.id, test);
    return g ? [{ app: a, gap: g }] : [];
  });
}

export interface Chart {
  test: string;
  title: string;
  /** Muted text after each value: the change against the Bare CLI, or the price. */
  side: "delta" | "usd";
  usdKey?: string;
}

// Results show charts only. What each test means and why an app is missing is told in the Report.
export const CHARTS: Record<Category, Chart[]> = {
  speed: [
    { test: "A1", title: "Cold start", side: "delta" },
    { test: "A2", title: "Relaunch after a normal quit", side: "delta" },
    { test: "A3", title: "New thread, ready to type", side: "delta" },
    { test: "A4", title: "Enter to the first word on screen", side: "delta" },
    { test: "A8", title: "Typing lag while 5 agents stream", side: "delta" },
    { test: "A11", title: "Opening a 2,000-message thread", side: "delta" },
  ],
  weight: [
    { test: "A5", title: "Memory with 5 idle threads", side: "delta" },
    { test: "A6", title: "CPU at rest, window in front", side: "delta" },
    { test: "A7", title: "Memory while 5 agents stream", side: "delta" },
    { test: "A10", title: "Memory each extra thread adds", side: "delta" },
  ],
  tokens: [
    { test: "B1", title: "Tokens sent for \u201chi\u201d", side: "usd", usdKey: "B1/usd" },
    { test: "B3", title: "Tokens for one real question", side: "usd", usdKey: "B3/usd" },
  ],
};

// B2 is drawn as a stack of the parts of the first request.
export const ANATOMY = {
  test: "B2",
  title: "What the first request carries",
  parts: [
    { key: "B2/system", label: "System prompt", tone: "ink" },
    { key: "B2/tools", label: "Tools", tone: "ash" },
    { key: "B2/mcp-tools", label: "MCP tools", tone: "signal" },
    { key: "B2/other", label: "Injected text and settings", tone: "dim" },
  ],
};

export function anatomy(appId: string) {
  const part = (k: string) => stat(appId, k)?.m ?? null;
  const system = part("B2/system");
  const tools = part("B2/tools");
  const mcp = part("B2/mcp-tools");
  const injected = part("B2/injected");
  const params = part("B2/params");
  if ([system, tools, mcp, injected, params].some((v) => v === null)) return null;
  const parts = [system!, tools!, mcp!, injected! + params!];
  return { parts, total: parts.reduce((a, b) => a + b, 0) };
}

// C1, Orchestrated Build. One run each. Values from results.json; the order is shipped, then time to green.
export interface BuildRow {
  app: App;
  shipped: number;
  minutes: number | null;
  tokens: number;
}

const SOLO = tests[BARE].tests["C1/solo-tokens-total"] as Stat;
export const SOLO_TOKENS = SOLO.m;

const c1 = (id: string): BuildRow => ({
  app: app(id),
  shipped: stat(id, "C1/shipped")!.m,
  minutes: stat(id, "C1/time-to-green")?.m ?? null,
  tokens: stat(id, "C1/tokens-total")!.m,
});

/** The apps that ran C1 with their own orchestration, fastest green first. */
export const BUILT = ["cloudroom", "super-engineering", "zeron", "paseo", "orca", "synara", "t3code", "bb", "superset"]
  .map(c1)
  .sort((x, y) => y.shipped - x.shipped || (x.minutes ?? Infinity) - (y.minutes ?? Infinity));

export const BUILD = {
  title: "Tokens for the whole build",
  rows: [...BUILT].sort((x, y) => x.tokens - y.tokens),
};

// What each app offers for orchestration (ADES.md) and what happened to it in this pass
// (the trigger in its profile or adapter, then the C1 rows).
const ran = (id: string, how: string) => {
  const r = c1(id);
  return `${how}: ${r.shipped} of 5 in ${r.minutes!.toFixed(1)} min`;
};
export const ORCHESTRATION: { id: string; offers: string; pass: string }[] = [
  { id: "bare-cli", offers: "Claude Code's own subagents", pass: "Ran the goal alone as the baseline: 5 of 5, done in 5.0 min" },
  { id: "bb", offers: "Manager threads that own child threads", pass: ran("bb", "Ran with /bb-cli") },
  { id: "capy", offers: "Subagents, and Captains (experimental)", pass: "Not run: its project stays bound to one folder, and our steps cannot move it yet" },
  { id: "claude-desktop", offers: "Subagents and messages between sessions", pass: "No start command decided yet" },
  { id: "cloudroom", offers: "A lead agent that spawns subagents", pass: ran("cloudroom", "Ran with /cloudroom on 187.0.0") },
  { id: "diri", offers: "The dirijor MCP, when configured", pass: "No start command proven yet" },
  { id: "emdash", offers: "None", pass: "Not supported" },
  { id: "monocode", offers: "/orchestrator, a lead with workers", pass: "Waits for a Confirm & start click we have not calibrated" },
  { id: "orca", offers: "Runs, tasks and workers (experimental)", pass: ran("orca", "Ran with /orchestration") },
  { id: "paseo", offers: "Agents that launch agents through Paseo tools", pass: ran("paseo", "Ran with its agent tools switched on") },
  { id: "super-engineering", offers: "A lead plus roles through the se CLI (experimental)", pass: ran("super-engineering", "Ran with orchestration switched on") },
  { id: "superset", offers: "The /paradev:orchestrate skill", pass: ran("superset", "Ran with /paradev:orchestrate") },
  { id: "synara", offers: "Worker subagents", pass: ran("synara", "Ran with its worker subagents") },
  { id: "t3code", offers: "delegate_task, one session per worker", pass: ran("t3code", "Ran with delegate_task") },
  { id: "traycer", offers: "Child agents with agent-to-agent messages", pass: "No start command proven yet" },
  { id: "zeron", offers: "Chats that open chats through its MCP, one level deep", pass: ran("zeron", "Ran with create_chats") },
];

// Reliability, C2 to C5, and the leak A12. One run each, so these are results, not ranks.
export const RELIABILITY = [
  { test: "C2", name: "Message delivery", text: "Three follow-up messages are sent while the agent works. Do they arrive, and are they applied." },
  { test: "C3", name: "Chat lock", text: "While agents work, a probe types into the composer. A lock is any moment it refuses typing for more than 2 s." },
  { test: "C4", name: "Agent killed", text: "The agent process is killed at 90 s. Does the task still finish, and does it need a manual continue." },
  { test: "C5", name: "Network cut", text: "The model API is blocked for 30 s at 90 s. Does the task carry on by itself." },
  { test: "C6", name: "App restart", text: "The app is quit and reopened at 90 s. Not run yet: our step that returns to the thread is not calibrated." },
  { test: "A12", name: "Leak", text: "How fast the app's memory grows during the reliability work, in MB per hour, with a 95 % interval." },
];

export const SURVIVAL = ["fail", "partial", "pass"] as const;

/** One app's reliability row: each cell is a value, or the gap that explains why there is none. */
export function reliability(appId: string) {
  const v = (k: string) => stat(appId, k);
  const g = (t: string) => gap(appId, t);
  const survival = (t: "C4" | "C5") => {
    const s = v(`${t}/survival`);
    return s ? { text: SURVIVAL[s.m], manual: (v(`${t}/manual-continue`)?.m ?? 0) > 0 } : null;
  };
  const leak = v("A12/slope");
  return {
    dropped: v("C2/dropped"),
    applied: v("C2/applied"),
    appliedGap: g("C2/applied") ?? g("C2"),
    locks: v("C3/locks"),
    longest: v("C3/longest-lock"),
    lockGap: g("C3"),
    c4: survival("C4"),
    c4Gap: g("C4"),
    c5: survival("C5"),
    c5Gap: g("C5"),
    leak,
    leakWindow: leak ? (leak as Stat & { window_min?: number }).window_min ?? null : null,
    leakCi: leak ? [(leak as Stat & { ci_lo?: number }).ci_lo ?? null, (leak as Stat & { ci_hi?: number }).ci_hi ?? null] : null,
  };
}

// What each app has, for the coverage table in the Report.
export function coverage(a: App) {
  const aKeys = METRICS.filter((m) => m.test.startsWith("A")).map((m) => m.key);
  const bKeys = ["B1/total", "B2/system", "B3/total", "B4/in-request"];
  const rKeys = ["C2/dropped", "C3/locks", "C4/survival", "C5/survival", "A12/slope"];
  const count = (keys: string[]) => keys.filter((k) => stat(a.id, k) !== null).length;
  const firstGap = (list: string[]) => list.map((t) => gap(a.id, t)).find(Boolean) ?? null;
  const built = BUILT.find((r) => r.app.id === a.id);
  const c1 =
    a.id === BARE
      ? "Solo, 5 of 5"
      : built
        ? `${built.shipped} of 5`
        : a.id === "emdash"
          ? "Not supported"
          : "Not calibrated";
  return {
    a: count(aKeys),
    aOf: aKeys.length,
    aGap: firstGap(TRACK_A),
    b: count(bKeys),
    bOf: bKeys.length,
    bGap: firstGap(TRACK_B),
    r: count(rKeys),
    rOf: rKeys.length,
    c1,
  };
}
