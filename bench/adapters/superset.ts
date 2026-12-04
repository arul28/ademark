// EL-PTY: official CLI in node-pty, plus a persistent pty-daemon (ADES.md 3.7). Superset is Paradev since desktop-v2.0.12
// (2026-12-03): app, helpers and data folders are named Paradev; the bundle id, team and main executable stay.
import { dirname, join } from "node:path";
import type { AdapterContext, AdeProfile, NativeProc } from "../core/contracts.ts";
import {
  CLAUDE_SETTINGS_ENV_KEYS,
  killPids,
  procsFor,
  runTool,
  setenv,
  syncClaudeSettingsEnv,
  trustClaudeFolder,
  trustClaudeTree,
  waitGone,
} from "./macos.ts";
import { loadProfile, profileAdapter } from "./profile.ts";

const adapter = profileAdapter({
  id: "superset",
  name: "Paradev",
  family: "EL-PTY",
  agents: ["claude", "codex"],
  // ADES.md 3.7: "open -a with the app name read at install (not installed yet)".
  appName: "Paradev",
  // ADES.md 3.7: bundle id not stated; read it from the installed bundle.
  bundleId: null,
  // ADES.md 3.7: drive is the `superset` CLI, deep links, hosted MCP server, SDK and CDP (unverified).
  drive: "cli",
  // ADES.md 3.7: "Data to move aside | ~/.superset/ (worktrees, sessions, bin); app database path unknown".
  dataDirs: ["~/.paradev"],
  // ADES.md 3.7: the pty-daemon may survive quit; its launch-agent label is unknown.
  launchAgents: [],
  // ADES.md 3.7: Electron set, pty-daemon, CLI processes.
  vendorDirs: ["~/.paradev"],
  // ADES.md 3.7: "New thread (A3) | ⌘N creates a worktree and branch under ~/.superset/worktrees".
  timed: { launch: [], newThread: [{ kind: "keys", combo: "cmd+n" }], send: [] },
});

// 2.0.8 filters the terminal environment (ALLOWED_ENV_VARS plus the SUPERSET_ and LC_ prefixes), so the launchd
// ANTHROPIC_BASE_URL of a Track A block never reaches the workspace's claude. Claude Code applies the "env" object of
// ~/.claude/settings.json to every session it starts, so the replay URL goes there instead, and the next block's
// sync removes it for the live tracks.
function syncClaudeEnv(ctx: AdapterContext): void {
  const values: Record<string, string> = {};
  for (const key of CLAUDE_SETTINGS_ENV_KEYS) {
    const value = ctx.env[key];
    if (value !== undefined) values[key] = value;
  }
  syncClaudeSettingsEnv(ctx, CLAUDE_SETTINGS_ENV_KEYS, values);
}

// Every workspace is a new git worktree and Claude Code asks trust for each new repo root, so the worktrees under the
// profile's claudeTrustScanDirs are rescanned while the app runs (profile.ts note, BLOCKER 2).
const TRUST_SCAN_MS = 250;
const TRUST_MAX_DEPTH = 3;
const trustedSeen = new Set<string>();
let trustTimer: ReturnType<typeof setInterval> | null = null;
let scanProfile: AdeProfile | null | undefined;

function scanDirs(): string[] {
  if (scanProfile === undefined) {
    try {
      scanProfile = loadProfile(adapter.id);
    } catch {
      scanProfile = null;
    }
  }
  return scanProfile?.claudeTrustScanDirs ?? [];
}

function scanTrustDirs(ctx: AdapterContext): void {
  try {
    trustClaudeTree(ctx, scanDirs(), trustedSeen, TRUST_MAX_DEPTH);
  } catch (error) {
    ctx.log(`trust scan failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function startTrustScan(ctx: AdapterContext): void {
  if (ctx.dryRun || scanDirs().length === 0) return;
  stopTrustScan();
  scanTrustDirs(ctx);
  trustTimer = setInterval(() => scanTrustDirs(ctx), TRUST_SCAN_MS);
  trustTimer.unref?.();
}

function stopTrustScan(): void {
  if (trustTimer !== null) {
    clearInterval(trustTimer);
    trustTimer = null;
  }
}

const resetApp = adapter.reset;
adapter.reset = async (ctx) => {
  stopTrustScan();
  await resetApp(ctx);
  // 2026-12-04: the first launch of gate-superset-2026-12-04T07-58-45Z-1 still ran the update check (main.log), so the
  // variable is set here too, before any path can open the app.
  setenv(ctx, "DISABLE_UPDATE_CHECK", "1");
};

const configureApp = adapter.configure;
adapter.configure = async (ctx, options) => {
  await configureApp(ctx, options);
  trustClaudeFolder(ctx, ctx.worktree);
  scanTrustDirs(ctx);
};

// 2026-12-04, control-2026-12-03T22-39-59Z-superset-4, A9 rep 1: "window_not_found: pid 86988 has no standard window".
// After a quit the pty-daemon stays as Contents/MacOS/Superset with ppid 1, and the main-pid pick takes the highest pid
// of that shape. The pids had wrapped during the night (the kept shells ran from 682 to 99508), so the relaunched app got
// a lower pid than the daemon and launch resized the daemon. A leftover with a pid above the next free pid is ended
// before the launch; its kept terminals end with it. Without a wrap the daemon stays, as the app leaves it.
export function wrappedLeftovers(procs: readonly NativeProc[], appPath: string, nextPid: number): number[] {
  if (!Number.isInteger(nextPid) || nextPid <= 0) return [];
  const macos = join(appPath, "Contents", "MacOS");
  return procs.filter((proc) => proc.ppid === 1 && dirname(proc.path) === macos && proc.pid > nextPid).map((proc) => proc.pid);
}

const LEFTOVER_EXIT_MS = 5000;

async function endWrappedLeftovers(ctx: AdapterContext): Promise<void> {
  const appPath = ctx.dryRun ? undefined : loadProfile(adapter.id)?.app.path;
  if (appPath === undefined) return;
  const procs = await procsFor(ctx, { bundlePaths: [appPath] });
  if (!procs.some((proc) => proc.ppid === 1)) return;
  const nextPid = Number(runTool(ctx, ["/bin/sh", "-c", "echo $$"]).trim());
  const pids = wrappedLeftovers(procs, appPath, nextPid);
  if (pids.length === 0) return;
  ctx.log(`launch: pids wrapped (next ${nextPid}); ending leftover ${pids.join(",")} so the main-pid pick finds the app`);
  // The daemon ends its sessions on SIGTERM (2026-12-04 note); one that does not end in time gets the harness's kill -9.
  for (const pid of pids) {
    try {
      runTool(ctx, ["kill", String(pid)]);
    } catch (error) {
      ctx.log(`launch: kill ${pid}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  killPids(ctx, await waitGone(ctx, pids, LEFTOVER_EXIT_MS));
}

// 2026-12-04: with machine off, launchd had no DISABLE_UPDATE_CHECK, so 2.0.13 downloaded 2.0.14 at launch and installed
// it at quit, and the block failed the install check. The app skips its update check on macOS while the variable is set.
const launchApp = adapter.launch;
adapter.launch = async (ctx) => {
  setenv(ctx, "DISABLE_UPDATE_CHECK", "1");
  await endWrappedLeftovers(ctx);
  const launched = await launchApp(ctx);
  syncClaudeEnv(ctx);
  startTrustScan(ctx);
  return launched;
};

const sendText = adapter.send;
adapter.send = async (ctx, text) => {
  syncClaudeEnv(ctx);
  await sendText(ctx, text);
};

// 2026-12-04, gate-superset-2026-12-04T16-45-20Z-1, A1 rep 1: "keys failed (exit 4): not_frontmost: pid 42703 is not the
// frontmost application", and the block ended. A2's quit had left the pty-daemon (42703, ppid 1), so A1's quit found no
// app: the profile quit took the daemon as the main pid and pressed Enter on it (the Enter that confirms Paradev's "Are
// you sure you want to quit?"), the front fallback ran `open` on the bundle, and the keys still went to the daemon.
// The app is the Contents/MacOS process that runs no script of app.asar (host-service.js and pty-daemon.js do).
const SCRIPT_ARG = /\/app\.asar\/dist\/main\/[^/\s]+\.js(\s|$)/;

export function runsApp(args: string, appPath: string): boolean {
  const executable = join(appPath, "Contents", "MacOS") + "/";
  return args.startsWith(executable) && !SCRIPT_ARG.test(args);
}

async function appRunning(ctx: AdapterContext): Promise<boolean> {
  const appPath = loadProfile(adapter.id)?.app.path;
  if (appPath === undefined) return true;
  const procs = await procsFor(ctx, { bundlePaths: [appPath] });
  const macos = join(appPath, "Contents", "MacOS");
  for (const proc of procs) {
    if (dirname(proc.path) !== macos) continue;
    let args: string;
    try {
      args = runTool(ctx, ["ps", "-o", "args=", "-p", String(proc.pid)]).trim();
    } catch {
      // Gone between the listing and the read.
      continue;
    }
    if (runsApp(args, appPath)) return true;
  }
  return false;
}

const quitApp = adapter.quit;
adapter.quit = async (ctx) => {
  stopTrustScan();
  if (ctx.dryRun || (await appRunning(ctx))) await quitApp(ctx);
  else ctx.log("quit: Paradev is not running (only its pty-daemon or nothing is left); nothing to quit");
  // ctx.env still holds this block's replay URL on Track A: the cleanup passes an empty map on purpose.
  syncClaudeSettingsEnv(ctx, CLAUDE_SETTINGS_ENV_KEYS, {});
};

export { adapter as superset };
