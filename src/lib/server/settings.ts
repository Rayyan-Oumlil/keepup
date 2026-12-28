import { join } from "node:path";
import { z } from "zod";
import { PROVIDER_NAMES, PROVIDERS } from "@/lib/model/providers";
import { readIfPresent, writeAtomic } from "./files";

const model = z.string().trim().min(1).max(120);

export const settingsInputSchema = z.object({
  provider: z.enum(PROVIDER_NAMES),
  apiKey: z.string().trim().max(500).optional(),
  designModel: model,
  editModel: model,
  baseUrl: z.url({ protocol: /^https?$/ }).max(300).optional(),
  exportDir: z.string().trim().max(400).optional(),
});

export type SettingsInput = z.infer<typeof settingsInputSchema>;
export type Settings = Omit<SettingsInput, "apiKey"> & { apiKey: string };

export type PublicSettings = Omit<Settings, "apiKey"> & { hasKey: boolean; keyHint: string };

/** What the browser may see. The key itself never leaves the server. */
export function publicSettings({ apiKey, ...rest }: Settings): PublicSettings {
  return { ...rest, hasKey: Boolean(apiKey), keyHint: apiKey.length > 8 ? apiKey.slice(-4) : "" };
}

/** A stored key is only ever sent to the provider and address it was entered for. */
export function keyFor(saved: Settings | null, target: Pick<SettingsInput, "provider" | "apiKey" | "baseUrl">): string {
  if (target.apiKey) return target.apiKey;
  return saved?.provider === target.provider && saved.baseUrl === target.baseUrl ? saved.apiKey : "";
}

function fromEnv(env: Record<string, string | undefined>): Settings | null {
  if (!env.MODEL_PROVIDER) return null;
  const parsed = z.enum(PROVIDER_NAMES).safeParse(env.MODEL_PROVIDER);
  if (!parsed.success) {
    throw new Error(`Unknown MODEL_PROVIDER "${env.MODEL_PROVIDER}". Use ${PROVIDER_NAMES.join(", ")}.`);
  }
  const provider = parsed.data;
  const { keyName, designModel, editModel } = PROVIDERS[provider];
  return {
    provider,
    apiKey: (keyName && env[keyName]) || "",
    designModel: env.MODEL_ID || designModel,
    editModel: env.EDIT_MODEL_ID || env.MODEL_ID || editModel,
    baseUrl: env.MODEL_BASE_URL || undefined,
  };
}

export function createSettingsStore(root: string, env: Record<string, string | undefined>) {
  const path = join(root, "settings.json");

  async function load(): Promise<Settings | null> {
    const raw = await readIfPresent(path);
    if (raw === null) return fromEnv(env);
    try {
      const saved = settingsInputSchema.parse(JSON.parse(raw));
      return { ...saved, apiKey: saved.apiKey ?? "" };
    } catch (cause) {
      throw new Error(`settings.json is unreadable (${path}). Fix or delete it.`, { cause });
    }
  }

  return {
    load,
    async save(input: SettingsInput): Promise<Settings> {
      const previous = await load().catch(() => null);
      const apiKey = keyFor(previous, input);
      if (!apiKey && PROVIDERS[input.provider].needsKey) throw new Error("Enter the API key for this provider.");
      const next: Settings = { ...input, apiKey };
      await writeAtomic(path, JSON.stringify(next, null, 2));
      return next;
    },
  };
}
