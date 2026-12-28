/** Safe to import in the browser: no secrets, only names and defaults. */
export const PROVIDER_NAMES = ["claude-code", "anthropic", "openai", "google", "openrouter", "groq", "cerebras", "custom", "demo"] as const;

export type ProviderName = (typeof PROVIDER_NAMES)[number];

export type ProviderInfo = {
  label: string;
  needsKey: boolean;
  keyName: string | null;
  keyUrl: string | null;
  /** Writes new screens. */
  designModel: string;
  /** Applies changes, where the wait is felt most. */
  editModel: string;
};

export const PROVIDERS: Record<ProviderName, ProviderInfo> = {
  "claude-code": {
    label: "Claude Code (your Claude plan, no key)",
    needsKey: false,
    keyName: null,
    keyUrl: null,
    designModel: "claude-opus-5-6",
    // Measured faster than Haiku through Claude Code, and it follows a request better.
    editModel: "claude-sonnet-5-6",
  },
  anthropic: {
    label: "Anthropic (Claude)",
    needsKey: true,
    keyName: "ANTHROPIC_API_KEY",
    keyUrl: "https://platform.claude.com/settings/keys",
    designModel: "claude-opus-5-6",
    editModel: "claude-haiku-5-5",
  },
  openai: {
    label: "OpenAI",
    needsKey: true,
    keyName: "OPENAI_API_KEY",
    keyUrl: "https://platform.openai.com/api-keys",
    designModel: "gpt-6.2-sol",
    editModel: "gpt-6-luna",
  },
  google: {
    label: "Google Gemini",
    needsKey: true,
    keyName: "GOOGLE_GENERATIVE_AI_API_KEY",
    keyUrl: "https://aistudio.google.com/apikey",
    designModel: "gemini-4-hydrogen",
    editModel: "gemini-3.5-flash-lite",
  },
  openrouter: {
    label: "OpenRouter",
    needsKey: true,
    keyName: "OPENROUTER_API_KEY",
    keyUrl: "https://openrouter.ai/keys",
    designModel: "anthropic/claude-opus-5.6",
    editModel: "anthropic/claude-haiku-5.5",
  },
  groq: {
    label: "Groq",
    needsKey: true,
    keyName: "GROQ_API_KEY",
    keyUrl: "https://console.groq.com/keys",
    designModel: "openai/gpt-oss-120b",
    editModel: "openai/gpt-oss-20b",
  },
  cerebras: {
    label: "Cerebras",
    needsKey: true,
    keyName: "CEREBRAS_API_KEY",
    keyUrl: "https://cloud.cerebras.ai",
    designModel: "gpt-oss-120b",
    editModel: "gpt-oss-120b",
  },
  custom: {
    label: "OpenAI-compatible server (Ollama, LM Studio, ...)",
    needsKey: false,
    keyName: "CUSTOM_API_KEY",
    keyUrl: null,
    designModel: "",
    editModel: "",
  },
  demo: {
    label: "Demo (scripted, no AI)",
    needsKey: false,
    keyName: null,
    keyUrl: null,
    designModel: "scripted",
    editModel: "scripted",
  },
};
