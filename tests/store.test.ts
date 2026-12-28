import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isLocalHost } from "@/lib/server/host";
import { createProjectStore, projectUpdateSchema, StaleWrite } from "@/lib/server/projects";
import { createSettingsStore, publicSettings } from "@/lib/server/settings";

let dir: string;
beforeEach(async () => void (dir = await mkdtemp(join(tmpdir(), "keepup-"))));
afterEach(async () => rm(dir, { recursive: true, force: true }));

const history = { nodes: [{ id: 0, parent: null, lastChild: null, label: "Start", spec: { root: "", elements: {} } }], current: 0 };

describe("host check", () => {
  it("accepts loopback names only, which blocks DNS rebinding", () => {
    for (const host of ["localhost:3000", "127.0.0.1:3217", "[::1]:3000", "localhost"]) expect(isLocalHost(host)).toBe(true);
    for (const host of ["evil.example", "localhost.evil.example", "192.168.1.4:3000", "", null]) expect(isLocalHost(host)).toBe(false);
  });
});

describe("settings", () => {
  const input = { provider: "anthropic", apiKey: "sk-ant-secret-1234", designModel: "d", editModel: "e" } as const;

  it("falls back to the environment until something is saved", async () => {
    const store = createSettingsStore(dir, { MODEL_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "from-env" });
    expect((await store.load())?.apiKey).toBe("from-env");
    await store.save(input);
    expect((await store.load())?.apiKey).toBe("sk-ant-secret-1234");
  });

  it("returns null when nothing is configured", async () => {
    expect(await createSettingsStore(dir, {}).load()).toBeNull();
  });

  it("never exposes the key to the browser", async () => {
    const view = publicSettings(await createSettingsStore(dir, {}).save(input));
    expect(JSON.stringify(view)).not.toContain("secret");
    expect(view).toMatchObject({ provider: "anthropic", hasKey: true, keyHint: "1234" });
  });

  it("keeps the saved key when an update omits it", async () => {
    const store = createSettingsStore(dir, {});
    await store.save(input);
    const next = await store.save({ provider: "anthropic", designModel: "d2", editModel: "e" });
    expect(next.apiKey).toBe("sk-ant-secret-1234");
    expect(next.designModel).toBe("d2");
  });

  it("does not carry a key over to a different provider", async () => {
    const store = createSettingsStore(dir, {});
    await store.save(input);
    await expect(store.save({ provider: "openai", designModel: "d", editModel: "e" })).rejects.toThrow(/key/i);
  });

  it("does not carry a key over to a different server address", async () => {
    const store = createSettingsStore(dir, {});
    await store.save({ ...input, provider: "custom", baseUrl: "http://127.0.0.1:11434/v1" });
    const next = await store.save({ provider: "custom", baseUrl: "https://elsewhere.example/v1", designModel: "d", editModel: "e" });
    expect(next.apiKey).toBe("");
  });

  it("fails loudly on a corrupt file instead of using something else", async () => {
    await writeFile(join(dir, "settings.json"), "{nope", "utf8");
    await expect(createSettingsStore(dir, {}).load()).rejects.toThrow(/settings\.json/);
  });
});

describe("projects", () => {
  it("takes a history only together with the version it was based on", () => {
    expect(projectUpdateSchema.safeParse({ history }).success).toBe(false);
    expect(projectUpdateSchema.safeParse({ history, baseRevision: 0 }).success).toBe(true);
    expect(projectUpdateSchema.safeParse({ name: "x" }).success).toBe(true);
  });

  it("creates, saves, lists and deletes", async () => {
    const store = createProjectStore(dir);
    const created = await store.create("Landing");
    await store.save(created.id, { name: "Landing v2", theme: "ink", history, baseRevision: 0 });
    expect((await store.get(created.id))?.name).toBe("Landing v2");
    expect((await store.list()).map((p) => p.name)).toEqual(["Landing v2"]);
    expect(JSON.parse(await readFile(join(dir, "projects", `${created.id}.json`), "utf8")).theme).toBe("ink");
    await store.remove(created.id);
    expect(await store.list()).toEqual([]);
  });

  it("counts history writes, and leaves the count alone for a rename", async () => {
    const store = createProjectStore(dir);
    const { id, revision } = await store.create("A");
    expect(revision).toBe(0);
    expect((await store.save(id, { history, baseRevision: 0 }))?.revision).toBe(1);
    expect((await store.save(id, { name: "B" }))?.revision).toBe(1);
  });

  it("refuses a write based on an older version, even when two arrive together", async () => {
    const { id } = await createProjectStore(dir).create("A");
    // Separate stores, as separate requests get.
    const results = await Promise.allSettled([1, 2].map(() => createProjectStore(dir).save(id, { history, baseRevision: 0 })));
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason).toBeInstanceOf(StaleWrite);
  });

  it("accepts a retry from the writer of the last version, whose answer got lost", async () => {
    const store = createProjectStore(dir);
    const { id } = await store.create("A");
    await store.save(id, { history, baseRevision: 0, writer: "tab-1" });
    expect((await store.save(id, { history, baseRevision: 0, writer: "tab-1" }))?.revision).toBe(2);
    await expect(store.save(id, { history, baseRevision: 0, writer: "tab-2" })).rejects.toBeInstanceOf(StaleWrite);
    await expect(store.save(id, { history, baseRevision: 0 })).rejects.toBeInstanceOf(StaleWrite);
  });

  it("opens a project saved before versions were counted", async () => {
    const store = createProjectStore(dir);
    const { id } = await store.create("Old");
    const file = join(dir, "projects", `${id}.json`);
    const { revision: _revision, ...old } = JSON.parse(await readFile(file, "utf8"));
    await writeFile(file, JSON.stringify(old), "utf8");
    expect((await store.get(id))?.revision).toBe(0);
  });

  it("refuses ids that could leave the folder", async () => {
    const store = createProjectStore(dir);
    for (const id of ["../settings", "a/b", "..", "A", ""]) {
      expect(await store.get(id)).toBeNull();
      await expect(store.remove(id)).rejects.toThrow();
    }
  });

  it("skips an unreadable project rather than losing the list", async () => {
    const store = createProjectStore(dir);
    await store.create("Good");
    await writeFile(join(dir, "projects", "broken.json"), "{", "utf8");
    expect((await store.list()).map((p) => p.name)).toEqual(["Good"]);
  });
});
