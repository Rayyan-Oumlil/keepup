/** The stores the routes and pages share. */
import { dataDir } from "./files";
import { createProjectStore } from "./projects";
import { createSettingsStore } from "./settings";

export const settingsStore = () => createSettingsStore(dataDir(), process.env);
export const projectStore = () => createProjectStore(dataDir());
