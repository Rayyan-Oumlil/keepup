/** The project routes, answered from the signed-in user's rows. */
import { drawingOf } from "@/lib/history/drawing";
import { createHistory, type History } from "@/lib/history/tree";
import type { Project, RecentProject } from "@/lib/server/projects";
import { THEMES } from "@/lib/theme/themes";

/** Carries the status that autosave reads to tell a conflict from a failure worth retrying. */
export class CloudError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

type Changes = Partial<Pick<Project, "name" | "theme" | "history" | "revision" | "writer">> & { updatedAt: string };

/** What the database must do. Every call sees the signed-in user's rows only. */
export type ProjectRows = {
  list(limit: number): Promise<Project[]>;
  get(id: string): Promise<Project | null>;
  insert(row: Pick<Project, "name" | "theme" | "history">): Promise<Project>;
  /** With `guard`, writes only over that revision or over the same window's own write. Says whether it wrote. */
  update(id: string, changes: Changes, guard?: { revision: number; writer?: string }): Promise<boolean>;
  remove(id: string): Promise<boolean>;
  /** Adds a screen made without an account, keeping its id. Does nothing if it is already there. */
  adopt(project: Project): Promise<void>;
};

const RECENT_LIMIT = 60;
const missing = () => new CloudError("No such project.", 404);

type Update = Partial<Pick<Project, "name" | "theme" | "history" | "writer">> & { baseRevision?: number };

export function createCloudProjects(rows: ProjectRows) {
  const need = async (id: string) => {
    const project = await rows.get(id);
    if (!project) throw missing();
    return project;
  };

  async function update(id: string, { baseRevision, writer, name, theme, history }: Update) {
    const changes: Changes = {
      ...(name !== undefined && { name }),
      ...(theme !== undefined && { theme }),
      ...(history && { history, writer, revision: (baseRevision ?? 0) + 1 }),
      updatedAt: new Date().toISOString(),
    };
    const guard = history ? { revision: baseRevision ?? 0, writer } : undefined;
    if (await rows.update(id, changes, guard)) return { ok: true, revision: changes.revision };
    await need(id);
    throw new CloudError("This project was changed in another window.", 409);
  }

  const recent = async (): Promise<RecentProject[]> =>
    (await rows.list(RECENT_LIMIT)).flatMap(({ id, name, updatedAt, history }) => {
      const spec = drawingOf(history as History);
      return spec ? [{ id, name, updatedAt, spec, steps: history.nodes.length - 1 }] : [];
    });

  return async function answer(method: string, url: string, data?: unknown): Promise<unknown> {
    const rest = url.replace(/^\/api\/projects\/?/, "");
    if (rest === "") {
      if (method !== "POST") return { projects: (await rows.list(RECENT_LIMIT)).map(({ id, name, updatedAt }) => ({ id, name, updatedAt })) };
      const history = createHistory() as Project["history"];
      return { project: await rows.insert({ name: (data as { name: string }).name, theme: THEMES[0], history }) };
    }
    if (rest === "recent") return { projects: await recent() };
    const id = decodeURIComponent(rest);
    if (method === "PUT") return update(id, data as Update);
    if (method === "DELETE") {
      if (!(await rows.remove(id))) throw missing();
      return { ok: true };
    }
    return { project: await need(id) };
  };
}
