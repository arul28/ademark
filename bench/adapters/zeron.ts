// NATIVE: Rust, GPUI; `claude -p` stream-json and `codex app-server` (ADES.md 3.10).
import { join, relative, sep } from "node:path";
import type { Adapter, AdapterContext, RunOptions, Trigger } from "../core/contracts.ts";
import { restore } from "../core/snapshot.ts";
import {
  isRealRun,
  killPids,
  moveAside,
  openBundle,
  paste,
  pause,
  pidsFor,
  press,
  quitApp,
  resizeWindow,
  restoreSeed,
  runTool,
  setJsonKeys,
  setenv,
  typeText,
  waitForPid,
  waitGone,
  writeTextFile,
  type PidHints,
} from "./macos.ts";
import { waitForEndOfTurn, type SessionAgent } from "./session-log.ts";
import { checkApp, cleanSnapshotDir, missingValue, planMessage, processHints } from "./support.ts";
import { AGENT_EXECUTABLES } from "../core/agents.ts";

const APP_NAME = "Zeron";
const APP_PATH = "/Applications/Zeron.app";
// Read from the installed bundle in the pilot (2026-10-20); ADES.md 3.10 did not state it.
const BUNDLE_ID = "sh.zeron.app";
const APP_LAUNCH_TIMEOUT_MS = 30_000;
const QUIT_TIMEOUT_MS = 10_000;
const WINDOW = { w: 1600, h: 1000 };
// ADES.md 3.10: data in ~/.zeron/profiles/local, worktrees in ~/.zeron/worktrees. The device id and UI settings next to
// them stay, so the device does not change between blocks.
const DATA_DIRS = ["~/.zeron/profiles/local", "~/.zeron/worktrees"];
const SEED_PATHS = [".zeron/profiles/local"];
const CODEX_WORDING = "ADES.md 3.10: Codex model and effort in the model picker; Codex is not signed in yet";
const STEP_MS = 700;
const UI_SETTINGS = "~/.zeron/ui-settings.json";
// Pilot 2026-10-20: with the factory `sidebarSort: lastUpdated`, viewing a session bumps it up a moment later, so
// `jumpSession` (cmd+1, cmd+2) opened a different session in each A11 rep. `created` keeps the order fixed.
const UI_SETTINGS_FIXED = { sidebarSort: "created" };
// 2026-12-01, Zeron 0.3.21: a new chat runs in a worktree of its own by default (bundle ui: `checkout = ui.state(
// "checkout", "worktree")`, choices "worktree" and "local", 'Local checkout: Work in the project's own folder.'). The
// night control-2026-12-01T13-08-58Z showed the seed answer in chat 'zeron/quiet-quartz' while Claude's session log was
// under ~/.zeron/worktrees, so waitDone, which reads the log under the arena folder, timed out on seed thread 1/5
// (zeron-1/zeron/failure-A-1.png). The new-chat defaults live outside DATA_DIRS, so reset sets them to "local".
const NEW_CHAT_DEFAULTS = "~/Library/Application Support/zeron/script-state/app.luau/screens%2Fchat%2Fcomposer.luau%3A%3Achat_new_defaults.json";
const NEW_CHAT_FIXED = { checkout: "local" };
// 2026-12-04, Zeron 0.3.24: the app reads each new-chat default from this file and none (not its factory value) for a
// missing key, so a file that held only `checkout` left the Access chip on 'Choose…' instead of 'Full access'. The app
// itself saves no `access` key when it was none, so reset writes it too.
const NEW_CHAT_ACCESS = { access: "full" };
// 2026-12-04, Zeron 0.3.24 (night control-2026-12-03T22-39-59Z, zeron-1 to zeron-3): a launch without these opens the
// first-run setup ('Your agents, anywhere.', 'Get started') instead of the main window, so the project walk and the seed
// prompt went into it and seed thread 1/5 timed out. Setup's way without an account (Skip for now, the look, the
// agents, Open Zeron) wrote the two empty markers and the device pages it passed. They live outside DATA_DIRS.
const SETUP_MARKERS = ["~/Library/Application Support/zeron/onboarded", "~/Library/Application Support/zeron/welcomed"];
const SETUP_PAGES = "~/Library/Application Support/zeron/script-state/app.luau/screens%2Fonboarding%2Fstate.luau%3A%3Aonboarding_done.json";
const SETUP_PAGES_DONE = { appearance: true, providers: true };

const APP_HINTS: PidHints = { bundlePaths: [APP_PATH], names: ["zeron"] };

// Pilot 2026-10-20 (results/pilot/findings.md), Zeron 0.2.114 at 1600 x 1000 points.
export const calibration = {
  // `newSession: mod-n` in ~/.zeron/ui-settings.json.
  newThreadShortcut: "cmd+n",
  // `newProject: mod-shift-n` opens a device picker, then a locations list (Home first, then the drives), then a folder
  // browser: typing filters the current folder, Enter opens the highlighted folder.
  // Zeron 0.3.15 (night control-2026-11-22T09-46-47Z, zeron/failure-A-1.png): Cmd+Enter no longer adds the folder being
  // browsed. The walk reached "Home > arena > zeron", Cmd+Enter did nothing, and the seed prompt went into the picker.
  // Source, /Applications/Zeron.app/Contents/Resources/ui: screens/shell/add_project.luau `folder_page` lists "Add this
  // folder" (id `add-here`, `run = M.add`) as the first row of every folder page, and ds/command_palette.luau `push`
  // clears the search and the highlight lands on the first row. `activate` runs Enter on that row; Cmd+Enter runs only
  // a row's `alt`, and `add-here` has none. So Enter on the opened folder's page adds it as the project.
  // Checked on 0.3.21, 2026-12-01 (results/calib-2026-12-01/zeron/z2c.png, z2f.png, z3.png): cmd+shift+n, Enter on
  // the device, Enter on Home, then 'arena' Enter and 'zeron' Enter (typing highlights the folder row first), then
  // Enter on 'Add this folder /Users/ademark/arena/zeron' added the project; the new chat reads 'zeron > main'.
  // Quit leaves the 'Zeron Engine' process running; it ended only on SIGTERM.
  newProjectShortcut: "cmd+shift+n",
  addProjectKeys: "enter",
};

export interface ZeronState {
  agent: SessionAgent;
  model: string | null;
  effort: string | null;
  pid: number | null;
  since: number;
  // The project folder added in this app session, so a relaunch in the same block does not add it again.
  project: string | null;
}

export const state: ZeronState = { agent: "claude", model: null, effort: null, pid: null, since: 0, project: null };

function pidOrZero(): number {
  return state.pid ?? 0;
}

// The folder browser lists one level at a time and filters by name, so the path is walked from Home.
export function projectSteps(home: string, folder: string): string[] {
  const rel = relative(home, folder);
  if (rel === "" || rel.startsWith("..")) throw new Error(`Zeron projects are added from Home; ${folder} is outside it`);
  return rel.split(sep);
}

async function addProject(ctx: AdapterContext, folder: string): Promise<void> {
  const pid = pidOrZero();
  await press(ctx, pid, calibration.newProjectShortcut);
  await pause(ctx, STEP_MS);
  // The only device, this Mac (ADES.md 3.10 "Local only").
  await press(ctx, pid, "enter");
  await pause(ctx, STEP_MS);
  // The locations list starts on Home (then the drives).
  await press(ctx, pid, "enter");
  await pause(ctx, STEP_MS);
  for (const name of projectSteps(ctx.home, folder)) {
    await typeText(ctx, pid, name);
    await pause(ctx, STEP_MS);
    await press(ctx, pid, "enter");
    await pause(ctx, STEP_MS);
  }
  await press(ctx, pid, calibration.addProjectKeys);
  await pause(ctx, STEP_MS);
  state.project = folder;
}

export const zeron: Adapter = {
  id: "zeron",
  name: "Zeron",
  family: "NATIVE",
  agents: ["claude", "codex"],
  calibration: {
    appName: APP_NAME,
    bundleId: BUNDLE_ID,
    // A new session centres the composer; its first line is here.
    // 2026-12-01, Zeron 0.3.21 (results/calib-2026-12-01/zeron/z4.png, z8.png): the box is x 600 to 1258, y 413 to
    // 532, and probe-region --search 560,400,720,85 returned 617,430 183x22 (the placeholder going away; ocr_found
    // false, the 8 point pad cuts the first letter). The 0.2.114 rect began at y 440 and read nothing on z4.png. This
    // one keeps about 10 points round that line and ends before the microphone at x 1190; an echo there was Ready at
    // 174 ms after cmd+n and at 206 ms in a later new chat (z-echo-new.json, z-echo-new2.json).
    composerRect: { x: 607, y: 421, w: 620, h: 40 },
    // With messages the composer is one line at the bottom, right of the + button and left of the microphone.
    // 2026-12-01, 0.3.21 (z5.png, z6.png): probe-region --search 600,900,580,60 returned 647,918 183x22; an echo
    // there was Ready at 210 ms (z-echo-active.json).
    activeComposerRect: { x: 637, y: 909, w: 540, h: 40 },
    // It reopens the last session, so at launch the composer is the bottom one. 2026-12-01, 0.3.21: after quit and
    // relaunch it reopened the thread with messages (z7.png) and probe-region returned the same 647,918 183x22.
    launchComposerRect: { x: 637, y: 909, w: 540, h: 40 },
    // Messages column, left of the chat panel at the top right.
    threadRect: { x: 270, y: 50, w: 1030, h: 840 },
    // The composer has focus in a new session.
    focusClick: null,
    // The chat panel (device, project, actions) and the usage rings under the composer update on their own.
    // 2026-12-01, 0.3.21: not changed. No chat panel shows at the top right any more (z5.png), and in every echo
    // frame the only dirty rect was the whole window, 0,0 1600x1000 (z-echo-*.json), so no mask can help and
    // settled_ms was null in all three echoes. The rings now sit at x 1205 to 1245 under the bottom composer and
    // at x 1232 to 1245, y 547 to 559 next to 'Opus 5.5 High' in a new chat.
    masks: [
      { x: 1310, y: 45, w: 290, h: 270 },
      { x: 1170, y: 960, w: 130, h: 36 },
    ],
    // ADES.md 3.10: drive is the `zeron` CLI, `zeron mcp`, WebSocket RPC and the zeron:// scheme. No CDP. Setup here
    // drives the UI with keys, because none of those adds a project.
    drive: "keys",
    dataDirs: DATA_DIRS,
    launchAgents: [],
  },
  login: { kind: "agent-cli", files: [], signIn: null },
  // C1: the engine injects its `zeron` MCP server into every agent run (docs/mcp.md, RunRequest.mcp), and
  // create_chats spawns child chats of their own. The trigger names the tool so the lead delegates through Zeron
  // instead of the provider's native subagents, which share its session and would not count.
  orchestrationTrigger: "Use create_chats to split this build across child chats and coordinate their work.",
  orchestrationWorkers: "sessions",
  get timed(): Adapter["timed"] {
    return {
      launch: [{ kind: "open", bundleId: BUNDLE_ID }],
      newThread: [{ kind: "keys", combo: calibration.newThreadShortcut }],
      send: [{ kind: "enter" }],
      // A11: `jumpSession: mod-1 ... mod-9` follows the sidebar, newest created first (UI_SETTINGS_FIXED). The long
      // thread is built last, so it is first; the next one is an A10 thread that holds the seed answer.
      longThread: [{ kind: "keys", combo: "cmd+1" }],
      shortThread: [{ kind: "keys", combo: "cmd+2" }],
    };
  },
  installCheck: () => checkApp(APP_NAME, APP_PATH),
  async reset(ctx: AdapterContext): Promise<void> {
    isRealRun(ctx);
    const appPids = await pidsFor(ctx, APP_HINTS);
    quitApp(ctx, APP_NAME);
    const alive = await waitGone(ctx, appPids, QUIT_TIMEOUT_MS);
    killPids(ctx, alive);
    setJsonKeys(ctx, UI_SETTINGS, UI_SETTINGS_FIXED);
    setJsonKeys(ctx, NEW_CHAT_DEFAULTS, NEW_CHAT_FIXED);
    setJsonKeys(ctx, NEW_CHAT_DEFAULTS, NEW_CHAT_ACCESS);
    for (const marker of SETUP_MARKERS) writeTextFile(ctx, marker, "");
    setJsonKeys(ctx, SETUP_PAGES, SETUP_PAGES_DONE);
    moveAside(ctx, "zeron", DATA_DIRS);
    restoreSeed(ctx, "zeron", SEED_PATHS);
    state.project = null;
    const dir = cleanSnapshotDir();
    if (ctx.dryRun) ctx.log(planMessage("restoreSnapshot", [dir, "(apply)"]));
    else restore(dir, ctx.home, { apply: true });
  },
  async configure(ctx: AdapterContext, options: RunOptions): Promise<void> {
    isRealRun(ctx);
    if (options.agent === "own") throw new Error("Zeron runs Claude and Codex only (ADES.md 3.10)");
    state.agent = options.agent;
    state.model = options.model;
    state.effort = options.effort;
    // Pilot: a new Claude session already starts `claude --model claude-opus-5-5 --effort high` (the pinned pair), and
    // permissions are factory. Codex needs the model picker, which is not calibrated yet.
    if (options.agent === "codex") missingValue(ctx, "codexModel", CODEX_WORDING);
    // Track C configures a fresh arena while the app is open; at block start the project is added after launch.
    if ((await pidsFor(ctx, APP_HINTS)).length > 0 && state.project !== ctx.worktree) {
      await addProject(ctx, ctx.worktree);
    }
  },
  async launch(ctx: AdapterContext): Promise<{ pid: number }> {
    isRealRun(ctx);
    for (const name of Object.keys(ctx.env).sort()) setenv(ctx, name, ctx.env[name]!);
    openBundle(ctx, BUNDLE_ID);
    const pid = await waitForPid(ctx, APP_HINTS, APP_LAUNCH_TIMEOUT_MS);
    if (!ctx.dryRun && pid === null) throw new Error(`${APP_NAME} did not start within 30 s`);
    state.pid = pid;
    await resizeWindow(ctx, pidOrZero(), WINDOW);
    if (state.project !== ctx.worktree) await addProject(ctx, ctx.worktree);
    return { pid: pidOrZero() };
  },
  async newThread(ctx: AdapterContext): Promise<void> {
    isRealRun(ctx);
    await press(ctx, pidOrZero(), calibration.newThreadShortcut);
    state.since = Date.now();
  },
  async send(ctx: AdapterContext, text: string): Promise<void> {
    isRealRun(ctx);
    state.since = Date.now();
    await paste(ctx, pidOrZero(), text);
    await press(ctx, pidOrZero(), "enter");
  },
  async waitDone(ctx: AdapterContext, timeoutMs: number): Promise<{ done: boolean; reason: string }> {
    isRealRun(ctx);
    if (ctx.dryRun) {
      ctx.log(
        planMessage("waitForEndOfTurn", [`agent=${state.agent}`, `cwd=${ctx.worktree}`, `timeoutMs=${timeoutMs}`]),
      );
      return { done: true, reason: "dry run" };
    }
    // Pilot: Claude runs in the project folder itself, so its session log is under that cwd.
    return waitForEndOfTurn({
      ctx,
      agent: state.agent,
      cwd: ctx.worktree,
      since: state.since || Date.now(),
      timeoutMs,
      pollMs: 2000,
      idleFallback: false,
    });
  },
  // ADES.md 3.10: worktrees in ~/.zeron/worktrees. A lead chat runs in the project folder itself (pilot note in
  // waitDone), but create_chats workers can get their own worktrees there, outside ctx.worktree.
  c1WorkerCwdPrefixes: (ctx: AdapterContext) => [join(ctx.home, ".zeron", "worktrees")],
  async quit(ctx: AdapterContext): Promise<void> {
    isRealRun(ctx);
    const appPids = await pidsFor(ctx, APP_HINTS);
    quitApp(ctx, APP_NAME);
    let alive = await waitGone(ctx, appPids, QUIT_TIMEOUT_MS);
    if (!ctx.dryRun) {
      const list = alive.length === 0 ? "none" : alive.join(",");
      ctx.log(`quit: attributed processes still alive after ${QUIT_TIMEOUT_MS / 1000} s: ${list}`);
    }
    // The window quits, the 'Zeron Engine' stays with the claude runs it keeps (calibration note, 0.3.21). The gate of
    // 2026-12-04 (0.3.24) ended A2 on it: '1 processes of the app were still running after the quit'. By hand a TERM
    // ended the engine and its claude child within 3 s, so the quit ends it the same way.
    if (alive.length === 0) return;
    for (const pid of alive) {
      try {
        runTool(ctx, ["kill", "-TERM", String(pid)]);
      } catch (error) {
        // Gone between the listing and the signal: that is what the quit wanted.
        if (!/no such process/i.test(error instanceof Error ? error.message : String(error))) throw error;
      }
    }
    alive = await waitGone(ctx, alive, QUIT_TIMEOUT_MS);
    if (!ctx.dryRun) ctx.log(`quit: after TERM, still alive: ${alive.length === 0 ? "none" : alive.join(",")}`);
  },
  // ADES.md 3.10: the app (engine in-process) plus claude and codex children. Pilot: a second `claude --model
  // claude-haiku-...` titles each chat.
  processes: () =>
    processHints({ bundlePaths: [APP_PATH], vendorDirs: ["~/.zeron"], agentExecutables: [...AGENT_EXECUTABLES] }),
};
