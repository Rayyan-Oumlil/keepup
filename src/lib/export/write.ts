import { stat } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import { readIfPresent, writeAtomic } from "@/lib/server/files";
import { ROOT_KEY, type Spec } from "@/lib/spec/types";
import { MARKER, screenFiles } from "./components";
import { themeStylesheet } from "./theme";

const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)$/;

/** Letters of any alphabet survive, so two names rarely end up in one folder. */
function slug(name: string): string {
  const tidy = name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 50);
  return !tidy || DEVICE.test(tidy) ? `screen-${tidy}`.replace(/-$/, "") : tidy;
}

/**
 * Writes the components into the user's own project. Only a subfolder of the
 * configured directory is touched, and only files Keepup wrote before.
 */
export async function writeIntoFolder(directory: string, name: string, spec: Spec, projectId: string) {
  if (!isAbsolute(directory)) throw new Error("Give the full path of the folder.");
  const info = await stat(directory).catch(() => null);
  if (!info?.isDirectory()) throw new Error(`The folder ${directory} does not exist.`);

  // The folder is the user's own, chosen at runtime: nothing for the bundler to trace.
  const folder = join(/*turbopackIgnore: true*/ resolve(directory), slug(name));
  const theme = spec.elements[spec.root || ROOT_KEY]?.props ?? {};
  const files: Record<string, string> = {
    ...screenFiles(spec),
    "theme.css": `/* ${MARKER}. Project ${projectId}. Exporting again overwrites this file. */\n${themeStylesheet(theme)}`,
  };

  const owner = (await readIfPresent(join(/*turbopackIgnore: true*/ folder, "theme.css")))?.match(/Project ([a-z0-9-]+)\./)?.[1];
  if (owner && owner !== projectId) {
    throw new Error(`${folder} holds the screen of another project. Rename this project, then write again.`);
  }

  // Check every file first, so a refusal leaves the folder as it was.
  for (const file of Object.keys(files)) {
    const existing = await readIfPresent(join(/*turbopackIgnore: true*/ folder, file));
    if (existing !== null && !existing.slice(0, 200).includes(MARKER)) {
      throw new Error(`${join(/*turbopackIgnore: true*/ folder, file)} was not written by Keepup, so nothing was changed.`);
    }
  }
  for (const [file, content] of Object.entries(files)) await writeAtomic(join(/*turbopackIgnore: true*/ folder, file), content);
  return { folder, files: Object.keys(files) };
}
