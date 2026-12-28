/** The project routes for a visitor without an account, answered from their own browser. */
import { drawingOf } from "@/lib/history/drawing";
import { createHistory, type History } from "@/lib/history/tree";
import type { Project, RecentProject } from "@/lib/server/projects";
import { THEMES } from "@/lib/theme/themes";

export type KeyValue = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

const PREFIX = "keepup:project:";
const RECENT_LIMIT = 60;

/** Every screen kept in this browser. */
export function browserProjects(storage: KeyValue): Project[] {
  return Array.from({ length: storage.length }, (_, i) => storage.key(i))
    .flatMap((key) => (key?.startsWith(PREFIX) ? [JSON.parse(storage.getItem(key)!) as Project] : []))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export const forgetBrowserProject = (storage: KeyValue, id: string) => storage.removeItem(PREFIX + id);

export function createBrowserProjects(storage: KeyValue) {
  const get = (id: string): Project | null => {
    const raw = storage.getItem(PREFIX + id);
    return raw === null ? null : (JSON.parse(raw) as Project);
  };
  const need = (id: string): Project => {
    const project = get(id);
    if (!project) throw new Error("No such project.");
    return project;
  };
  const write = (project: Project): Project => {
    try {
      storage.setItem(PREFIX + project.id, JSON.stringify(project));
    } catch {
      throw new Error("Your browser's storage is full. Delete an old screen and try again.");
    }
    return project;
  };
  const all = () => browserProjects(storage);

  const create = (name: string): Project => {
    const now = new Date().toISOString();
    const history = createHistory() as Project["history"];
    return write({ id: crypto.randomUUID(), name, theme: THEMES[0], history, revision: 0, createdAt: now, updatedAt: now });
  };

  const update = (id: string, changes: Partial<Project> & { baseRevision?: number }) => {
    const { baseRevision, writer, name, theme, history } = changes;
    const existing = need(id);
    const own = writer !== undefined && writer === existing.writer;
    if (history && baseRevision !== existing.revision && !own) throw new Error("This project was changed in another window.");
    const revision = history ? existing.revision + 1 : existing.revision;
    write({
      ...existing,
      ...(name !== undefined && { name }),
      ...(theme !== undefined && { theme }),
      ...(history && { history, writer }),
      revision,
      updatedAt: new Date().toISOString(),
    });
    return { ok: true, revision };
  };

  const recent = (): RecentProject[] =>
    all()
      .flatMap(({ id, name, updatedAt, history }) => {
        const spec = drawingOf(history as History);
        return spec ? [{ id, name, updatedAt, spec, steps: history.nodes.length - 1 }] : [];
      })
      .slice(0, RECENT_LIMIT);

  return function answer(method: string, url: string, data?: unknown): unknown {
    const rest = url.replace(/^\/api\/projects\/?/, "");
    if (rest === "") {
      if (method === "POST") return { project: create((data as { name: string }).name) };
      return { projects: all().map(({ id, name, updatedAt }) => ({ id, name, updatedAt })) };
    }
    if (rest === "recent") return { projects: recent() };
    const id = decodeURIComponent(rest);
    if (method === "PUT") return update(id, data as Partial<Project> & { baseRevision?: number });
    if (method === "DELETE") {
      need(id);
      storage.removeItem(PREFIX + id);
      return { ok: true };
    }
    return { project: need(id) };
  };
}
