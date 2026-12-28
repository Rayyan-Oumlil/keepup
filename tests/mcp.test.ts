import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { commit, createHistory, undo } from "@/lib/history/tree";
import { createMcpServer } from "@/lib/mcp/server";
import { createProjectStore, type Project } from "@/lib/server/projects";
import { build } from "./helpers";

let root = "";
let client: Client;
let project: Project;

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const result = await client.callTool({ name, arguments: args });
  return { text: (result.content as { text: string }[])[0].text, failed: Boolean(result.isError) };
};

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "keepup-mcp-"));
  const store = createProjectStore(root);
  project = await store.create("Shop front");
  const history = commit(createHistory(), build('<header data-section="header"><h1>Old</h1></header>'), "first");
  const newer = commit(history, build('<main data-section="hero"><h1 class="text-4xl">Fresh bread</h1></main>'), "second");
  await store.save(project.id, { history: newer as Project["history"], baseRevision: 0 });

  const [near, far] = InMemoryTransport.createLinkedPair();
  await createMcpServer(store).connect(far);
  client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(near);
});

afterEach(async () => {
  await client.close();
  await rm(root, { recursive: true, force: true });
});

describe("MCP server", () => {
  it("offers read-only tools", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["get_screen", "list_projects"]);
    expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
  });

  it("lists projects", async () => {
    expect((await call("list_projects")).text).toContain(`Shop front (id ${project.id})`);
  });

  it("returns the screen on display as React components with its theme", async () => {
    const { text } = await call("get_screen", { project: "shop FRONT" });
    expect(text).toContain("// Hero.tsx");
    expect(text).toContain("Fresh bread");
    expect(text).toContain("// theme.css");
    expect(text).not.toContain(">Old<");
  });

  it("returns HTML when asked, following undo", async () => {
    const store = createProjectStore(root);
    const saved = (await store.get(project.id))!;
    await store.save(project.id, { history: undo(saved.history as never) as Project["history"], baseRevision: saved.revision });
    const { text } = await call("get_screen", { project: project.id, format: "html" });
    expect(text).toContain("<h1>Old</h1>");
    expect(text).not.toContain("Fresh bread");
  });

  it("says what exists when the project is unknown", async () => {
    const reply = await call("get_screen", { project: "nope" });
    expect(reply.failed).toBe(true);
    expect(reply.text).toContain("Shop front");
  });
});
