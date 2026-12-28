/** Where the Claude Code program is, without going through a shell. */
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { ClaudeCodeError } from "./error";

type Env = Record<string, string | undefined>;

const EXE = process.platform === "win32" ? "claude.exe" : "claude";

const command = (path: string): string[] => (/\.[cm]?js$/.test(path) ? [process.execPath, path] : [path]);

const exists = (path: string) => existsSync(/*turbopackIgnore: true*/ path);

/** The copy that ships inside the VS Code extension, newest first. */
function fromVsCode(home: string): string | undefined {
  const folder = join(home, ".vscode", "extensions");
  if (!exists(folder)) return undefined;
  return readdirSync(/*turbopackIgnore: true*/ folder)
    .filter((name) => name.startsWith("anthropic.claude-code-"))
    .sort((a, b) => b.localeCompare(a, "en", { numeric: true }))
    .map((name) => join(folder, name, "resources", "native-binary", EXE))
    .find(exists);
}

export function findClaude(env: Env = process.env, home: string = homedir()): string[] {
  const chosen = env.CLAUDE_CODE_PATH;
  if (chosen) {
    if (!exists(chosen)) throw new ClaudeCodeError(`CLAUDE_CODE_PATH points to a file that does not exist: ${chosen}`);
    return command(chosen);
  }
  const onPath = (env.PATH ?? env.Path ?? "").split(delimiter).filter(Boolean).map((folder) => join(folder, EXE));
  const found = [join(home, ".local", "bin", EXE), ...onPath].find(exists) ?? fromVsCode(home);
  if (!found) {
    throw new ClaudeCodeError("Claude Code was not found. Install it, or set CLAUDE_CODE_PATH to the claude program.");
  }
  return command(found);
}
