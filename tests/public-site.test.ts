import { describe, expect, it } from "vitest";
import { createCloudProjects, type ProjectRows } from "@/lib/cloud/projects";
import type { Project } from "@/lib/server/projects";
import { publicAllows } from "@/lib/server/gate";

function memory(): ProjectRows {
  const map = new Map<string, Project>();
  return {
    list: async () => [...map.values()],
    get: async (id) => map.get(id) ?? null,
    insert: async (row) => {
      const project = { ...row, id: "p1", revision: 0, createdAt: "now", updatedAt: "now" } as Project;
      map.set(project.id, project);
      return project;
    },
    update: async (id, changes, guard) => {
      const now = map.get(id);
      if (!now || (guard && guard.revision !== now.revision && guard.writer !== now.writer)) return false;
      map.set(id, { ...now, ...changes });
      return true;
    },
    remove: async (id) => map.delete(id),
  };
}

const drawn = { nodes: [{ id: 0, parent: null, lastChild: null, label: "Start", spec: { root: "a", elements: { a: { type: "div", children: ["b"] } } } }], current: 0 };

describe("public gate", () => {
  it("opens only what the site needs", () => {
    expect(publicAllows("GET", "/")).toBe(true);
    expect(publicAllows("POST", "/api/generate")).toBe(true);
    expect(publicAllows("GET", "/api/vendor/lucide.js")).toBe(true);
    for (const [method, path] of [["GET", "/api/settings"], ["POST", "/api/settings"], ["POST", "/api/settings/test"],
      ["POST", "/api/export/write"], ["GET", "/api/projects"], ["DELETE", "/api/projects/x"], ["GET", "/api/generate"]]) {
      expect(publicAllows(method, path)).toBe(false);
    }
  });
});

describe("cloud projects", () => {
  const make = async () => {
    const answer = createCloudProjects(memory());
    await answer("POST", "/api/projects", { name: "Home" });
    return answer;
  };
  const url = "/api/projects/p1";

  it("creates, saves, lists and deletes a screen", async () => {
    const answer = await make();
    expect(await answer("PUT", url, { history: drawn, baseRevision: 0, writer: "w" })).toEqual({ ok: true, revision: 1 });
    expect((await answer("GET", "/api/projects/recent") as { projects: unknown[] }).projects).toHaveLength(1);
    await answer("DELETE", url);
    await expect(answer("GET", url)).rejects.toMatchObject({ status: 404 });
  });

  it("refuses a write from an older window", async () => {
    const answer = await make();
    await answer("PUT", url, { history: drawn, baseRevision: 0, writer: "w" });
    await expect(answer("PUT", url, { history: drawn, baseRevision: 0, writer: "other" })).rejects.toMatchObject({ status: 409 });
  });
});
