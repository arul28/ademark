// EL-SDK: Claude Agent SDK and `codex app-server` (ADES.md 3.6).
import type { AdapterContext, NativeProc } from "../core/contracts.ts";
import {
  bootout,
  launchAgentPids as parseLaunchAgentPids,
  mainPid,
  procsFor,
  runTool,
  waitGone,
  type PidHints,
} from "./macos.ts";
import { profileAdapter } from "./profile.ts";

const APP_PATH = "/Applications/Cloudroom.app";
const APP_BINARY = `${APP_PATH}/Contents/MacOS/Cloudroom`;
// 184: Squirrel submits this job when it has staged an update; it waits for the app to end and then replaces the bundle.
const SHIPIT = "dev.cloudroom.gui.ShipIt";
const TERM_TIMEOUT_MS = 30_000;

export const cloudroom = profileAdapter({
  id: "cloudroom",
  name: "Cloudroom",
  family: "EL-SDK",
  agents: ["claude", "codex"],
  appName: "Cloudroom",
  // ADES.md 3.6 does not print the bundle id; it is read from the installed bundle.
  bundleId: "dev.cloudroom.gui",
  // ADES.md 3.6: drive is `room-cli`, the cloudroom:// scheme, CDP and webhooks.
  drive: "cli",
  // ADES.md 3.6: "Data to move aside | ~/.cloudroom/skills; thread database path unknown, find in pilot".
  dataDirs: ["~/.cloudroom"],
  // ADES.md 3.6: KeepAlive LaunchAgent seen on this Mac; boot it out while other ADEs run. Its label hashes the home
  // folder, so both bench accounts are listed, plus the Squirrel updater job.
  launchAgents: ["dev.cloudroom.preview.f8aefe896ce44968", "dev.cloudroom.preview.86e6d7d7b43e198e", SHIPIT],
  // ADES.md 3.6: Electron set plus the KeepAlive LaunchAgent.
  vendorDirs: ["~/.cloudroom"],
});

// 129: the preview LaunchAgent runs the app's own binary under launchd, so after a quit the profile adapter takes it for
// the app, waits, and presses Return on a process with no window. That stops the block at "not_frontmost". reset boots
// the agent out anyway, so it does that first. quit leaves the agent alone, because A9 measures what it keeps alive.
const { reset, quit } = cloudroom;

function appHints(): PidHints {
  return { bundlePaths: [APP_PATH], launchAgents: cloudroom.calibration.launchAgents };
}

function activeLaunchAgentPids(ctx: AdapterContext): Set<number> {
  return new Set(parseLaunchAgentPids(runTool(ctx, ["launchctl", "list"]), cloudroom.calibration.launchAgents));
}

function underAny(procs: readonly NativeProc[], roots: ReadonlySet<number>): Set<number> {
  const parent = new Map(procs.map((proc) => [proc.pid, proc.ppid]));
  const excluded = new Set(roots);
  for (const proc of procs) {
    let cur: number | undefined = proc.pid;
    for (let depth = 0; depth < 32 && cur !== undefined && cur > 1; depth++) {
      if (roots.has(cur)) {
        excluded.add(proc.pid);
        break;
      }
      cur = parent.get(cur);
    }
  }
  return excluded;
}

async function appStillOpen(ctx: AdapterContext): Promise<boolean> {
  const agents = activeLaunchAgentPids(ctx);
  const procs = await procsFor(ctx, { bundlePaths: [APP_PATH] });
  return procs.some((proc) => proc.path === APP_BINARY && proc.ppid === 1 && !agents.has(proc.pid));
}

// 2026-12-04: when any local agent thread is running (A7/A10 streams still active at A9, or A9 sessions-kept),
// before-quit opens a native "N agents are still working." sheet (src/desktop-quit-prompt.ts: buttons ["Quit",
// "Cancel"], defaultId 1 = Cancel). The profile quit's AppleScript event and Enter never confirm it, leaving Cloudroom
// and its agents alive through A9 and blocking relaunch. Cloudroom installs its own SIGTERM/SIGINT handler
// (src/desktop-shutdown.ts: registerDesktopShutdownSignalHandlers), which runs stopOwnedRuntime() (the same runtime
// shutdown as clicking Quit), sets quitting = true so before-quit skips the dialog, sets exitCode 143 (which also
// skips electron-updater's autoInstallOnAppQuit), and calls app.quit(). Waiting excludes the KeepAlive preview
// LaunchAgent and its children so waitGone returns as soon as the app exits while leaving the LaunchAgent alive for A9.
export async function terminateMain(ctx: AdapterContext): Promise<void> {
  const pid = await mainPid(ctx, appHints());
  if (pid === null) return;
  const procs = await procsFor(ctx, { bundlePaths: [APP_PATH] });
  const excluded = underAny(procs, activeLaunchAgentPids(ctx));
  const pids = procs.filter((proc) => !excluded.has(proc.pid)).map((proc) => proc.pid);
  try {
    runTool(ctx, ["kill", "-TERM", String(pid)]);
  } catch (error) {
    if (!/no such process/i.test(error instanceof Error ? error.message : String(error))) throw error;
    return;
  }
  const alive = await waitGone(ctx, pids.length > 0 ? pids : [pid], TERM_TIMEOUT_MS);
  if (!ctx.dryRun) {
    const list = alive.length === 0 ? "none" : alive.join(",");
    ctx.log(`quit: Cloudroom after TERM to ${pid}, still alive after ${TERM_TIMEOUT_MS / 1000} s: ${list}`);
  }
}

cloudroom.reset = async (ctx) => {
  for (const label of cloudroom.calibration.launchAgents) bootout(ctx, label);
  await terminateMain(ctx);
  await reset(ctx);
};

// 2026-12-04: the app updated itself from 184 to 185 at the quit of a control run. Booting the ShipIt job out before the
// quit keeps the pinned build; it is the updater, not a process the app keeps alive for its own work.
cloudroom.quit = async (ctx) => {
  bootout(ctx, SHIPIT);
  await terminateMain(ctx);
  if (!ctx.dryRun && !(await appStillOpen(ctx))) return;
  try {
    await quit(ctx);
  } catch (error) {
    if (await appStillOpen(ctx)) throw error;
    ctx.log("quit: the app is gone, only its LaunchAgent is alive");
  }
};
