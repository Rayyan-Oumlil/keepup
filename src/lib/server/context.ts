/** The stores the routes and pages share. */
import { join } from "node:path";
import { isPublicSite } from "@/lib/publicSite";
import { dataDir } from "./files";
import { createProjectStore } from "./projects";
import { createSettingsStore } from "./settings";

/** The hosted site has no saved settings: the owner chooses the model and key in the environment. */
// claude-code on a public site is for the owner's own testing: every visitor spends that subscription
const hostedProvider = () => (process.env.MODEL_PROVIDER === "claude-code" ? "claude-code" : "anthropic");
export const settingsStore = () =>
  isPublicSite()
    ? createSettingsStore(join(dataDir(), "public"), { ...process.env, MODEL_PROVIDER: hostedProvider() })
    : createSettingsStore(dataDir(), process.env);
export const projectStore = () => createProjectStore(dataDir());
