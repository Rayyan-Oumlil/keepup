import { describe, expect, it } from "vitest";
import { createBrowserProjects, type KeyValue } from "@/lib/browser/projects";
import { publicAllows } from "@/lib/server/gate";

function memory(): KeyValue {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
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

describe("browser projects", () => {
  const make = () => {
    const answer = createBrowserProjects(memory());
    const { project } = answer("POST", "/api/projects", { name: "Home" }) as { project: { id: string } };
    return { answer, url: `/api/projects/${project.id}` };
  };

  it("creates, saves, lists and deletes a screen", () => {
    const { answer, url } = make();
    expect(answer("PUT", url, { history: drawn, baseRevision: 0, writer: "w" })).toEqual({ ok: true, revision: 1 });
    expect((answer("GET", "/api/projects/recent") as { projects: unknown[] }).projects).toHaveLength(1);
    answer("DELETE", url);
    expect(() => answer("GET", url)).toThrow("No such project.");
  });

  it("refuses a write from an older window", () => {
    const { answer, url } = make();
    answer("PUT", url, { history: drawn, baseRevision: 0, writer: "w" });
    expect(() => answer("PUT", url, { history: drawn, baseRevision: 0, writer: "other" })).toThrow("another window");
  });
});
