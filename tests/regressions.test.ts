// Each case reproduces a bug found in review.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as exportRoute } from "@/app/api/export/route";
import { POST as writeRoute } from "@/app/api/export/write/route";
import { POST as generate } from "@/app/api/generate/route";
import { createDocumentStream } from "@/lib/html/stream";
import { EMPTY_SPEC } from "@/lib/spec/types";
import { build, findKey } from "./helpers";

const page = build('<main><h1>Pricing</h1><a href="javascript:alert(1)">a</a></main>');

const run = (scope: string | null, reply: string) => {
  const stream = createDocumentStream(page, scope);
  stream.push(reply);
  stream.end();
  return stream;
};

describe("names inherited from Object are not elements", () => {
  it.each(["toString", "valueOf", "hasOwnProperty", "__proto__", "constructor"])("refuses %s", (key) => {
    for (const mode of ["replace", "append", "remove", "attrs"]) {
      const stream = run(null, `<kp-edit target="${key}" mode="${mode}" class="x"><p>y</p></kp-edit>`);
      expect(stream.applied()).toBe(0);
      expect(stream.spec()).toEqual(page);
    }
    const kept = run(findKey(page, "h1"), `<h1 data-k="${key}">Plans</h1>`);
    // The new element takes the selected one's key, never the name the reply asked for.
    expect(findKey(kept.spec(), "h1", "Plans")).toBe(findKey(page, "h1"));
    expect(Object.hasOwn(kept.spec().elements, key)).toBe(false);
  });
});

describe("API routes", () => {
  let data = "";
  beforeEach(async () => {
    data = await mkdtemp(join(tmpdir(), "keepup-routes-"));
    vi.stubEnv("KEEPUP_DATA_DIR", data);
    vi.stubEnv("MODEL_PROVIDER", "demo");
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(data, { recursive: true, force: true });
  });

  const json = { "content-type": "application/json" };
  const body = JSON.stringify({ utterance: "a login form", spec: EMPTY_SPEC, scope: null });
  const post = (headers: Record<string, string>, payload = body) =>
    new Request("http://localhost/api/x", { method: "POST", headers: { host: "localhost", ...headers }, body: payload });

  it("accepts its own page and refuses cross-site or non-JSON posts", async () => {
    const own = await generate(post({ ...json, origin: "http://localhost" }));
    expect(own.status).toBe(200);
    expect(own.headers.get("x-keepup-model")).toBe("scripted");
    expect(await own.text()).toContain("Welcome back");
    for (const route of [generate, exportRoute, writeRoute]) {
      expect((await route(post({ ...json, origin: "http://evil.test" }))).status).toBe(403);
      expect((await route(post({ "content-type": "text/plain" }))).status).toBe(415);
    }
  });

  it("rejects deeply nested export input without crashing", async () => {
    const deep = `${"[".repeat(5000)}${"]".repeat(5000)}`;
    const payload = `{"spec":{"root":"a","elements":{"a":{"type":"div","props":{"class":${deep}},"children":[]}}}}`;
    expect((await exportRoute(post(json, payload))).status).toBe(400);
  });

  it("never writes to a folder named by the request", async () => {
    const reply = await writeRoute(post(json, JSON.stringify({ spec: page, name: "x", projectId: "p1", exportDir: data })));
    expect(reply.status).toBe(400);
    expect((await reply.json()).error).toContain("Settings");
  });

  it("drops script links on the way in", () => {
    expect(page.elements[findKey(page, "a")].props).toEqual({});
  });
});
