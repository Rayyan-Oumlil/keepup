/** The pool shared by every request of this server. */
import { buildSystemPrompt } from "@/lib/model/prompt";
import { MAX_OUTPUT } from "@/lib/model/tier";
import { findClaude } from "./binary";
import { createPool } from "./pool";
import { launchFor, runClaude, type ClaudeRequest } from "./run";

const IDLE_MS = 5 * 60_000;

export const claudePool = createPool({ idleMs: IDLE_MS });
process.once("exit", () => claudePool.dispose());

export const askClaude = (request: Omit<ClaudeRequest, "command" | "system">) =>
  runClaude(claudePool, { ...request, command: findClaude(), system: buildSystemPrompt() });

/** Starts both models ahead of the first request. Costs no usage. */
export function warmClaude(models: { designModel: string; editModel: string }) {
  const command = findClaude();
  const system = buildSystemPrompt();
  for (const model of [models.designModel, models.editModel]) {
    claudePool.warm(launchFor({ command, system, model, maxOutput: MAX_OUTPUT }));
  }
}
