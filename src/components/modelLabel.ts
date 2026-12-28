import type { PublicSettings } from "@/lib/server/settings";

/** What the model button says, so it is always clear what will answer. */
export function modelLabel(settings: PublicSettings | null): string {
  if (!settings) return "Choose a model";
  if (settings.provider === "demo") return "Demo model (scripted)";
  if (settings.provider === "claude-code") return "Claude Code";
  return settings.designModel;
}
