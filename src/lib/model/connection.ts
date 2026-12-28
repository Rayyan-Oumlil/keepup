import { findClaude } from "./claude/binary";
import { claudeSignIn } from "./claude/status";
import type { ProviderName } from "./providers";

export const BASE_URLS = {
  openai: "https://api.openai.com/v1",
  google: "https://generativelanguage.googleapis.com/v1beta/openai",
  openrouter: "https://openrouter.ai/api/v1",
  groq: "https://api.groq.com/openai/v1",
  cerebras: "https://api.cerebras.ai/v1",
} as const;

const TIMEOUT_MS = 15_000;
const CLAUDE_CODE_MODELS = ["claude-haiku-5-5", "claude-opus-5-6", "claude-sonnet-5-6"];

export type Credentials = { provider: ProviderName; apiKey: string; baseUrl?: string };

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

type ModelList = { data?: { id?: unknown }[]; models?: { name?: unknown }[] };

const bearer = (key: string): Record<string, string> => (key ? { authorization: `Bearer ${key}` } : {});

function endpoints({ provider, apiKey, baseUrl }: Credentials): { url: string; headers: Record<string, string> }[] {
  switch (provider) {
    case "anthropic":
      return [{ url: "https://api.anthropic.com/v1/models?limit=100", headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01" } }];
    case "google":
      return [{ url: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", headers: { "x-goog-api-key": apiKey } }];
    // The model list is public there, so only the key endpoint proves anything.
    case "openrouter":
      return [`${BASE_URLS.openrouter}/key`, `${BASE_URLS.openrouter}/models`].map((url) => ({ url, headers: bearer(apiKey) }));
    case "custom": {
      if (!baseUrl) throw new Error("Enter the server address.");
      return [{ url: `${baseUrl.replace(/\/+$/, "")}/models`, headers: bearer(apiKey) }];
    }
    case "claude-code":
    case "demo":
      return [];
    default:
      return [{ url: `${BASE_URLS[provider]}/models`, headers: bearer(apiKey) }];
  }
}

function idsFrom(body: ModelList): string[] {
  const named = body.models?.map((m) => String(m.name ?? "").replace(/^models\//, "")) ?? [];
  const data = Array.isArray(body.data) ? body.data.map((m) => String(m.id ?? "")) : [];
  return [...data, ...named].filter(Boolean).sort();
}

/** Proves the key works and returns the models it can use. Costs no tokens. */
export async function listModels(credentials: Credentials, fetcher: FetchLike = fetch): Promise<string[]> {
  // No list to fetch: the check is that the program is there and signed in with a plan.
  if (credentials.provider === "claude-code") {
    await claudeSignIn(findClaude());
    return [...CLAUDE_CODE_MODELS];
  }
  let body: ModelList = {};
  for (const { url, headers } of endpoints(credentials)) {
    const response = await fetcher(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) }).catch((cause) => {
      throw new Error("Could not reach the provider. Check your connection or the server address.", { cause });
    });
    // The provider body is never forwarded: some echo part of the key.
    if (response.status === 401 || response.status === 403) throw new Error("The provider rejected this API key.");
    if (!response.ok) throw new Error(`The provider answered with status ${response.status}.`);
    body = (await response.json()) as ModelList;
  }
  return idsFrom(body);
}
