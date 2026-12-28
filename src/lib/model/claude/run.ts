/** One request to the model through the Claude Code program, as text chunks. */
import { createInterface } from "node:readline";
import { canSkipThinking } from "@/lib/model/reasoning";
import { claudeEnv } from "./env";
import { ClaudeCodeError } from "./error";
import type { Launch, Pool } from "./pool";

export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

export type ClaudeRequest = {
  command: string[];
  model: string;
  system: string;
  maxOutput: number;
  content: ContentBlock[];
  signal: AbortSignal;
  silenceMs?: number;
};

type CliEvent = {
  type?: string;
  subtype?: string;
  apiKeySource?: string;
  parent_tool_use_id?: string | null;
  event?: { delta?: { type?: string; text?: string } };
  rate_limit_info?: { status?: string; resetsAt?: number };
  is_error?: boolean;
  result?: string;
  stop_reason?: string;
};

const SILENCE_MS = 120_000;
const MODEL_NAME = /^[a-z0-9][a-z0-9.\-[\]]*$/i;

/** Everything the program needs to start. It takes no tools, settings, hooks or servers of yours. */
export function launchFor({ command, model, system, maxOutput }: Omit<ClaudeRequest, "content" | "signal">): Launch {
  if (!MODEL_NAME.test(model)) throw new ClaudeCodeError(`"${model}" is not a model name. Check Settings.`);
  const args = [
    "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
    "--model", model, "--effort", "low", "--tools", "", "--strict-mcp-config", "--safe-mode", "--setting-sources", "",
    "--no-session-persistence", "--disable-slash-commands", "--system-prompt", system,
  ];
  const thinking: Record<string, string> = canSkipThinking(model) ? { MAX_THINKING_TOKENS: "0" } : {};
  return { command, args, env: claudeEnv({ CLAUDE_CODE_MAX_OUTPUT_TOKENS: String(maxOutput), ...thinking }) };
}

const at = (seconds?: number) =>
  seconds ? ` It opens again at ${new Date(seconds * 1000).toLocaleString()}.` : " Try again later.";

function explainResult(text: string, limitedUntil: number | null): string {
  if (limitedUntil !== null || /hit your limit|usage limit|rate limit/i.test(text)) {
    return `Your Claude plan limit is reached. Wait before trying again.${at(limitedUntil || undefined)}`;
  }
  if (/not logged in|\/login|authentication|oauth/i.test(text)) {
    return "Claude Code is not signed in. Open Claude Code, sign in with your plan, then try again.";
  }
  if (/model/i.test(text)) return "Claude Code cannot use this model on your plan. Pick another in Settings.";
  return "Claude Code could not complete the request. See the server log.";
}

export async function* runClaude(pool: Pool, request: ClaudeRequest): AsyncGenerator<string> {
  const spec = launchFor(request);
  const running = pool.take(spec);
  pool.warm(spec);
  const { child, ended, errors } = running;
  const stop = () => void child.kill();
  request.signal.addEventListener("abort", stop);

  let silent = false;
  let finished = false;
  let limitedUntil: number | null = null;
  let timer: NodeJS.Timeout | undefined;
  const watch = () => {
    clearTimeout(timer);
    timer = setTimeout(() => ((silent = true), stop()), request.silenceMs ?? SILENCE_MS);
  };

  try {
    if (request.signal.aborted) return;
    watch();
    child.stdin.end(`${JSON.stringify({ type: "user", message: { role: "user", content: request.content } })}\n`);

    for await (const line of createInterface({ input: child.stdout, crlfDelay: Infinity })) {
      watch();
      let event: CliEvent;
      try {
        event = JSON.parse(line) as CliEvent;
      } catch {
        continue;
      }
      if (request.signal.aborted) return;
      if (event.type === "system" && event.subtype === "init" && !["none", "oauth", undefined].includes(event.apiKeySource)) {
        throw new ClaudeCodeError("Claude Code would bill an API key, not your plan. Sign it in with your plan and try again.");
      }
      if (event.type === "rate_limit_event" && event.rate_limit_info?.status === "rejected") {
        limitedUntil = event.rate_limit_info.resetsAt ?? 0;
      }
      const delta = event.type === "stream_event" && !event.parent_tool_use_id ? event.event?.delta : undefined;
      if (delta?.type === "text_delta" && delta.text) yield delta.text;
      if (event.type !== "result") continue;
      finished = true;
      if (event.is_error || event.subtype !== "success") {
        console.error("claude code failed", event.subtype, event.result);
        throw new ClaudeCodeError(explainResult(event.result ?? "", limitedUntil));
      }
      if (event.stop_reason === "max_tokens") throw new ClaudeCodeError("The reply hit the length limit and was cut off.");
      if (event.stop_reason === "refusal") throw new ClaudeCodeError("The model declined this request.");
      return;
    }

    if (request.signal.aborted) return;
    if (silent) throw new ClaudeCodeError("Claude Code stopped answering. Try again.");
    console.error("claude code ended early", await ended, errors());
    throw new ClaudeCodeError("Claude Code stopped unexpectedly. See the server log.");
  } finally {
    clearTimeout(timer);
    request.signal.removeEventListener("abort", stop);
    // A finished program exits by itself; anything else must not keep using your limit.
    if (!finished) stop();
  }
}
