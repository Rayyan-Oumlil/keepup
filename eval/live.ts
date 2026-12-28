/** Runs turns against whatever model is saved in Settings, without the web server. */
import { replySource } from "../src/lib/model/source";
import { dataDir } from "../src/lib/server/files";
import { createSettingsStore, type Settings } from "../src/lib/server/settings";
import type { Fetcher } from "../src/lib/session/runTurn";
import { toResponse } from "./respond";

export async function liveSettings(): Promise<Settings> {
  const settings = await createSettingsStore(dataDir(), process.env).load();
  if (!settings || settings.provider === "demo") {
    throw new Error("No real model is set up. Open the app, go to Settings and save an API key.");
  }
  return settings;
}

export const liveFetcher =
  (settings: Settings): Fetcher =>
  async (body, signal) =>
    toResponse(replySource(settings, body, signal));
