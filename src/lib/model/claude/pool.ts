/** Claude Code takes about two seconds to start, so one is kept ready for the next request. */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { claudeFolder } from "./env";

export type Launch = { command: string[]; args: string[]; env: NodeJS.ProcessEnv };

export type Running = {
  child: ChildProcessWithoutNullStreams;
  /** Resolves with the exit code once the program has ended. */
  ended: Promise<number | null>;
  errors: () => string;
};

function launch({ command: [exe, ...prefix], args, env }: Launch): Running {
  const child = spawn(exe, [...prefix, ...args], { env, cwd: claudeFolder(), windowsHide: true });
  let errors = "";
  child.stderr.on("data", (data) => (errors = (errors + data).slice(-2000)));
  child.stdin.on("error", () => {});
  const ended = new Promise<number | null>((resolve) => {
    child.on("close", resolve);
    child.on("error", (error) => {
      errors += error.message;
      resolve(null);
    });
  });
  return { child, ended, errors: () => errors };
}

const alive = ({ child }: Running) => child.exitCode === null && !child.killed;

const keyOf = ({ command, args, env }: Launch) =>
  JSON.stringify([command, args, env.MAX_THINKING_TOKENS, env.CLAUDE_CODE_MAX_OUTPUT_TOKENS]);

export function createPool({ idleMs }: { idleMs: number }) {
  const waiting = new Map<string, { running: Running; timer: NodeJS.Timeout }>();

  function drop(key: string) {
    const entry = waiting.get(key);
    if (!entry) return;
    clearTimeout(entry.timer);
    waiting.delete(key);
    return entry.running;
  }

  return {
    take(spec: Launch): Running {
      const ready = drop(keyOf(spec));
      return ready && alive(ready) ? ready : launch(spec);
    },
    warm(spec: Launch) {
      const key = keyOf(spec);
      const current = waiting.get(key);
      if (current && alive(current.running)) return;
      drop(key);
      const running = launch(spec);
      const timer = setTimeout(() => drop(key)?.child.kill(), idleMs);
      timer.unref();
      waiting.set(key, { running, timer });
    },
    idle: () => waiting.size,
    dispose() {
      for (const key of [...waiting.keys()]) drop(key)?.child.kill();
    },
  };
}

export type Pool = ReturnType<typeof createPool>;
