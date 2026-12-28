import type { ProviderName } from "./providers";

type Options = Record<string, Record<string, string | { type: string } | { effort: string }>>;

const CAN_DISABLE_THINKING = /claude-haiku-5/;
const NO_EFFORT = /claude-haiku-4|claude-sonnet-4-5/;
/** Models that answer well with thinking switched off, which is much faster. */
export const canSkipThinking = (modelId: string): boolean => CAN_DISABLE_THINKING.test(modelId);
const TAKES_FALLBACKS = /^claude-(opus-5-6|opus-5-5|opus-5|sonnet-5-6|sonnet-5-5|fable-5-[12])$/;

function anthropic(modelId: string): Options {
  if (NO_EFFORT.test(modelId)) return {};
  if (CAN_DISABLE_THINKING.test(modelId)) {
    return { anthropic: { thinking: { type: "disabled" }, effort: "low" } };
  }
  return {
    anthropic: TAKES_FALLBACKS.test(modelId) ? { effort: "low", fallbacks: "default" } : { effort: "low" },
  };
}

/** Reasoning is turned as low as each model accepts: time to first element is the product. */
export function reasoningOptions(provider: ProviderName, modelId: string): Options {
  switch (provider) {
    case "anthropic":
      return anthropic(modelId);
    case "openai":
      return { openai: { reasoningEffort: /luna|terra/.test(modelId) ? "none" : "low" } };
    case "google":
      return { google: { reasoningEffort: "low" } };
    case "openrouter":
      return { openrouter: { reasoning: { effort: /haiku|luna/.test(modelId) ? "none" : "low" } } };
    case "groq":
    case "cerebras":
      return { [provider]: { reasoningEffort: /qwen/.test(modelId) ? "none" : "low" } };
    default:
      return {};
  }
}

export function acceptsImages(provider: ProviderName, modelId: string): boolean {
  if (provider === "groq" || provider === "cerebras") return /qwen/.test(modelId);
  return provider !== "demo";
}
