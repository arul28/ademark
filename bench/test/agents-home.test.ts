import { describe, expect, test } from "bun:test";
import { homeEntry } from "../core/agents.ts";
import { parseDisplayplacer } from "../core/manifest.ts";

describe("a run user with another home (ADEMARK_RUN_USER)", () => {
  test("the profiles' /Users/ademark folder follows the run user's home", () => {
    const entry = "/Users/ademark/.local/share/claude/versions/";
    expect(homeEntry(entry, "/Users/ademark")).toBe(entry);
    expect(homeEntry(entry, "/Users/computer")).toBe("/Users/computer/.local/share/claude/versions/");
    expect(homeEntry("~/.local/bin/claude", "/Users/computer")).toBe("/Users/computer/.local/bin/claude");
    expect(homeEntry("claude", "/Users/computer")).toBe("claude");
  });

  test("a display that system_profiler does not list is read from displayplacer", () => {
    const list = [
      "Resolution: 1920x1080",
      'displayplacer "id:37D8832A-2D66-02CA-B9F7-8F30A301B230 res:1920x1080 hz:60 color_depth:7 enabled:true scaling:off origin:(0,0) degree:0"',
    ].join("\n");
    expect(parseDisplayplacer(list)).toEqual({ width: 1920, height: 1080, scale: 1, refresh_hz: 60 });
  });
});
