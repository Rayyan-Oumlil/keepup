import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Sign-in and location settings stay; anything that could bill a key or reroute requests goes. */
const KEPT = new Set(["CLAUDE_CONFIG_DIR", "CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CODE_GIT_BASH_PATH"]);

export function claudeEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const inherited = Object.entries(process.env).filter(([name]) => KEPT.has(name) || !/^(ANTHROPIC_|CLAUDE)/i.test(name));
  return { ...Object.fromEntries(inherited), ...extra } as NodeJS.ProcessEnv;
}

/** An empty folder, so that no project files or instructions are picked up. */
export function claudeFolder(): string {
  const folder = join(tmpdir(), "keepup-claude");
  mkdirSync(/*turbopackIgnore: true*/ folder, { recursive: true });
  return folder;
}
