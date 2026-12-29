import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commit, createHistory, undo } from "@/lib/history/tree";
import { createProjectStore } from "@/lib/server/projects";
import { projectNameFrom } from "@/lib/session/projectName";
import type { Spec } from "@/lib/spec/types";
import { withTheme } from "@/lib/theme/apply";

const SCREEN: Spec = {
  root: "root",
  elements: {
    root: { type: "#root", props: {}, children: ["h"] },
    h: { type: "h1", props: {}, children: [] },
  },
};

describe("projectNameFrom", () => {
  it.each([
    ["a pricing page for a scheduling app, three plans", "Pricing page for a scheduling app"],
    ["Create me a sign-in screen for a banking app", "Sign-in screen for a banking app"],
    ["an online shop dashboard", "Online shop dashboard"],
    ["  ", null],
    ["?!", null],
  ])("turns %j into %j", (utterance, name) => {
    expect(projectNameFrom(utterance)).toBe(name);
  });

  it.each([["Une page d’accueil pour mon café", "Page d’accueil pour mon café"], ["fais-moi un menu", "Menu"], ["les horaires", "Horaires"]])("reads French: %s", (utterance, name) => {
    expect(projectNameFrom(utterance)).toBe(name);
  });

  it("stays short and cuts between words", () => {
    const name = projectNameFrom("a landing page for an extraordinarily complicated enterprise procurement platform")!;
    expect(name.length).toBeLessThanOrEqual(40);
    expect(name).toBe("Landing page for an extraordinarily");
  });
});

describe("withTheme", () => {
  it("keeps the screen and changes its tokens", () => {
    const dark = withTheme(SCREEN, { theme: "ink" });
    expect(dark.elements.root.props).toEqual({ theme: "ink" });
    expect(withTheme(dark, { radius: "0" }).elements.root.props).toEqual({ theme: "ink", radius: "0" });
    expect(SCREEN.elements.root.props).toEqual({});
  });
});

describe("recent projects", () => {
  let dir: string;
  beforeEach(async () => void (dir = await mkdtemp(join(tmpdir(), "keepup-home-"))));
  afterEach(async () => {
    vi.useRealTimers();
    await rm(dir, { recursive: true, force: true });
  });

  it("still shows a screen that was undone to blank", async () => {
    const store = createProjectStore(dir);
    const project = await store.create("Undone");
    const history = undo(commit(createHistory(), SCREEN, "draw"));
    await store.save(project.id, { history: history as never, baseRevision: 0 });
    expect(await store.recent(6)).toMatchObject([{ id: project.id, spec: SCREEN }]);
  });

  it("lists drawn screens, newest first, without empty ones", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const store = createProjectStore(dir);
    const draw = async (name: string, at: string) => {
      vi.setSystemTime(new Date(at));
      const project = await store.create(name);
      await store.save(project.id, { history: commit(createHistory(), SCREEN, "draw") as never, baseRevision: 0 });
      return project.id;
    };
    const older = await draw("Older", "2026-01-01T00:00:00Z");
    await store.create("Empty");
    const newer = await draw("Newer", "2026-02-01T00:00:00Z");

    const recent = await store.recent(6);
    expect(recent.map((p) => p.id)).toEqual([newer, older]);
    expect(recent[0]).toMatchObject({ name: "Newer", spec: SCREEN, steps: 1 });
    expect(await store.recent(1)).toHaveLength(1);
  });
});
