import { dataDir } from "./files";
import { createProjectStore } from "./projects";
import { createSettingsStore } from "./settings";

export const settingsStore = () => createSettingsStore(dataDir(), process.env);
export const projectStore = () => createProjectStore(dataDir());

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Browsers send Origin on writes; a mismatch means another site is driving the request. */
export function crossSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  return Boolean(origin) && URL.parse(origin as string)?.host !== request.headers.get("host");
}
