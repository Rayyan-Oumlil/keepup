import { randomUUID } from "node:crypto";
import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { createHistory, currentSpec, type History } from "@/lib/history/tree";
import { historySchema } from "@/lib/spec/schema";
import { isEmptySpec, type Spec } from "@/lib/spec/types";
import { THEMES } from "@/lib/theme/themes";
import { readIfPresent, withFileLock, writeAtomic } from "./files";

export const PROJECT_ID = /^[a-z0-9-]{1,40}$/;
export const projectName = z.string().trim().min(1).max(80);

const fields = {
  name: projectName,
  theme: z.enum(THEMES),
  history: historySchema,
};
const revision = z.number().int().min(0);
/** Names the window that wrote, so that its own retry is not mistaken for another window. */
const writer = z.string().min(1).max(40);

export const projectUpdateSchema = z
  .object({ ...fields, baseRevision: revision, writer })
  .partial()
  .refine((update) => !update.history || update.baseRevision !== undefined, "A history needs the version it was based on.");

const projectSchema = z.object({
  ...fields,
  id: z.string().regex(PROJECT_ID),
  /** Counts history writes, so that an older window cannot overwrite a newer one. */
  revision: revision.default(0),
  writer: writer.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export class StaleWrite extends Error {
  constructor() {
    super("This project was changed in another window.");
  }
}

export type Project = z.infer<typeof projectSchema>;
type ProjectUpdate = z.infer<typeof projectUpdateSchema>;
export type ProjectSummary = Pick<Project, "id" | "name" | "updatedAt">;
/** Enough to show a project as a picture. */
export type RecentProject = ProjectSummary & { spec: Spec; steps: number };

/** What is on screen, or if that was undone to blank, the latest step that had something. */
function drawingOf(history: History): Spec | null {
  const current = currentSpec(history);
  if (!isEmptySpec(current)) return current;
  return history.nodes.findLast((node) => !isEmptySpec(node.spec))?.spec ?? null;
}

export function createProjectStore(root: string) {
  const folder = join(root, "projects");
  const fileFor = (id: string) => join(folder, `${id}.json`);
  const write = async (project: Project) => {
    await writeAtomic(fileFor(project.id), JSON.stringify(project));
    return project;
  };

  async function get(id: string): Promise<Project | null> {
    if (!PROJECT_ID.test(id)) return null;
    const raw = await readIfPresent(fileFor(id));
    if (raw === null) return null;
    try {
      return projectSchema.parse(JSON.parse(raw));
    } catch (error) {
      console.error(`Unreadable project file ${fileFor(id)}`, error);
      return null;
    }
  }

  async function all(): Promise<Project[]> {
    const names = await readdir(folder).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return [] as string[];
      throw error;
    });
    const ids = names.filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5));
    const projects = await Promise.all(ids.map(get));
    return projects.filter((p): p is Project => p !== null).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  return {
    get,
    async list(): Promise<ProjectSummary[]> {
      return (await all()).map(({ id, name, updatedAt }) => ({ id, name, updatedAt }));
    },
    /** The newest projects that ever had something drawn, shown by their latest drawing. */
    async recent(limit: number): Promise<RecentProject[]> {
      return (await all())
        .flatMap(({ id, name, updatedAt, history }) => {
          const spec = drawingOf(history as History);
          return spec ? [{ id, name, updatedAt, spec, steps: history.nodes.length - 1 }] : [];
        })
        .slice(0, limit);
    },
    create(name: string): Promise<Project> {
      const now = new Date().toISOString();
      return write({
        id: randomUUID(),
        name,
        theme: THEMES[0],
        history: createHistory() as Project["history"],
        revision: 0,
        createdAt: now,
        updatedAt: now,
      });
    },
    save(id: string, { baseRevision, writer, ...changes }: ProjectUpdate): Promise<Project | null> {
      return withFileLock(fileFor(id), async () => {
        const existing = await get(id);
        if (!existing) return null;
        // A window that wrote last is only behind because the answer never reached it.
        const own = writer !== undefined && writer === existing.writer;
        if (changes.history && baseRevision !== existing.revision && !own) throw new StaleWrite();
        const counted = changes.history ? { revision: existing.revision + 1, writer } : {};
        return write({ ...existing, ...changes, ...counted, updatedAt: new Date().toISOString() });
      });
    },
    async remove(id: string): Promise<void> {
      if (!PROJECT_ID.test(id)) throw new Error("Invalid project id.");
      await withFileLock(fileFor(id), () => rm(fileFor(id), { force: true }));
    },
  };
}
