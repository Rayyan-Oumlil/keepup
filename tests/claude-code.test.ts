import { tmpdir } from "node:os";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { findClaude } from "@/lib/model/claude/binary";
import { createPool } from "@/lib/model/claude/pool";
import { runClaude, type ClaudeRequest } from "@/lib/model/claude/run";
import { claudeSignIn } from "@/lib/model/claude/status";

const FAKE = [process.execPath, resolve("tests/fake-claude.mjs")];
const pool = createPool({ idleMs: 60_000 });
afterEach(() => {
  pool.dispose();
  vi.unstubAllEnvs();
});

const request = (text: string, extra: Partial<ClaudeRequest> = {}): ClaudeRequest => ({
  command: FAKE,
  model: "claude-opus-5-6",
  system: "Design.",
  maxOutput: 1000,
  content: [{ type: "text", text }],
  signal: new AbortController().signal,
  ...extra,
});

async function read(text: string, extra: Partial<ClaudeRequest> = {}) {
  let out = "";
  for await (const chunk of runClaude(pool, request(text, extra))) out += chunk;
  return out;
}

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("Claude Code as a model", () => {
  it("streams the reply text and leaves the thinking out", async () => {
    expect(await read("hello")).toBe("<main></main>");
  });

  it("runs with no tools, no settings of yours and no API key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-should-not-pass");
    vi.stubEnv("ANTHROPIC_BASE_URL", "http://elsewhere");
    vi.stubEnv("CLAUDECODE", "1");
    vi.stubEnv("CLAUDE_CONFIG_DIR", "C:/config");
    const setup = JSON.parse(await read("setup"));
    expect(setup.keys).toEqual(expect.arrayContaining(["CLAUDE_CONFIG_DIR", "CLAUDE_CODE_MAX_OUTPUT_TOKENS"]));
    expect(setup.keys).not.toContain("ANTHROPIC_API_KEY");
    expect(setup.keys).not.toContain("ANTHROPIC_BASE_URL");
    expect(setup.keys).not.toContain("CLAUDECODE");
    const flag = (name: string) => setup.args[setup.args.indexOf(name) + 1];
    expect(flag("--tools")).toBe("");
    expect(flag("--setting-sources")).toBe("");
    expect(flag("--system-prompt")).toBe("Design.");
    expect(flag("--model")).toBe("claude-opus-5-6");
    expect(setup.args).toEqual(expect.arrayContaining(["--safe-mode", "--strict-mcp-config", "--no-session-persistence"]));
    expect(setup.args).not.toContain("hello");
    expect(setup.maxOutput).toBe("1000");
    expect(setup.thinking).toBeNull();
    expect(resolve(setup.cwd)).not.toBe(resolve("."));
  });

  it("turns thinking off for the fast edit model", async () => {
    expect(JSON.parse(await read("setup", { model: "claude-haiku-5-5" })).thinking).toBe("0");
  });

  it("passes a reference picture along", async () => {
    const content: ClaudeRequest["content"] = [
      { type: "image", source: { type: "base64", media_type: "image/png", data: "AAAA" } },
      { type: "text", text: "setup" },
    ];
    expect(JSON.parse(await read("", { content })).kinds).toEqual(["image", "text"]);
  });

  it("refuses to carry on if an API key would be billed", async () => {
    await expect(read("billed")).rejects.toThrow(/API key/);
  });

  it.each([
    ["limit", /limit.*again/i],
    ["logged out", /sign in/i],
    ["cut", /length limit/i],
    ["crash", /stopped unexpectedly/i],
  ])("explains a failure: %s", async (text, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(read(text)).rejects.toThrow(message);
    await expect(read(text)).rejects.not.toThrow(/secret internal detail/);
    vi.mocked(console.error).mockRestore();
  });

  it("rejects a model name that is not one", async () => {
    await expect(read("hello", { model: "--dangerously-skip-permissions" })).rejects.toThrow(/model/i);
  });

  it("keeps a process ready for the next request", async () => {
    const first = await read("pid");
    expect(pool.idle()).toBe(1);
    const second = await read("pid");
    expect(second).not.toBe(first);
    expect(pool.idle()).toBe(1);
  });

  it("stops the program when the request is cancelled", async () => {
    const abort = new AbortController();
    const run = runClaude(pool, request("hang", { signal: abort.signal }));
    const pid = Number((await run.next()).value);
    expect(alive(pid)).toBe(true);
    abort.abort();
    expect((await run.next()).done).toBe(true);
    await vi.waitFor(() => expect(alive(pid)).toBe(false));
  });

  it("gives up on a program that goes silent", async () => {
    await expect(read("hang", { silenceMs: 300 })).rejects.toThrow(/stopped answering/i);
  });
});

describe("finding Claude Code", () => {
  it("takes the path it is given, and says so when it is wrong", () => {
    expect(findClaude({ CLAUDE_CODE_PATH: FAKE[1] }, tmpdir())).toEqual(FAKE);
    expect(() => findClaude({ CLAUDE_CODE_PATH: "C:/nope/claude.exe" }, tmpdir())).toThrow(/CLAUDE_CODE_PATH/);
  });

  it("falls back to the newest one inside VS Code", async () => {
    const home = await mkdtemp(join(tmpdir(), "keepup-home-"));
    const name = process.platform === "win32" ? "claude.exe" : "claude";
    const bundled = (version: string) =>
      join(home, ".vscode", "extensions", `anthropic.claude-code-${version}-x`, "resources", "native-binary");
    for (const version of ["2.1.99", "2.1.358"]) {
      await mkdir(bundled(version), { recursive: true });
      await writeFile(join(bundled(version), name), "");
    }
    expect(findClaude({ PATH: "" }, home)).toEqual([join(bundled("2.1.358"), name)]);
    await rm(home, { recursive: true, force: true });
    expect(() => findClaude({ PATH: "" }, home)).toThrow(/not found/i);
  });
});

describe("the sign-in check", () => {
  it("accepts a Claude plan sign-in without repeating who it is", async () => {
    expect(await claudeSignIn(FAKE)).toEqual({ plan: "pro" });
  });

  it.each([["none"], ["api_key"]])("refuses %s", async (method) => {
    vi.stubEnv("FAKE_AUTH", method);
    await expect(claudeSignIn(FAKE)).rejects.toThrow(/sign in/i);
  });
});
