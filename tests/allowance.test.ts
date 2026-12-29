import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runTurn } from "@/lib/session/runTurn";
import { failureChunk, LEFT_HEADER } from "@/lib/session/wire";
import { EMPTY_SPEC } from "@/lib/spec/types";

const reply = vi.hoisted(() => ({ chunks: [] as string[] }));
vi.mock("@/lib/model/source", () => ({
  modelFor: () => "test-model",
  replySource: async function* () {
    yield* reply.chunks;
  },
}));
vi.mock("@/lib/server/context", () => ({ settingsStore: () => ({ load: async () => ({ provider: "claude-code" }) }) }));

import { POST } from "@/app/api/generate/route";

const asked: string[] = [];
beforeEach(() => {
  asked.length = 0;
  vi.stubEnv("NEXT_PUBLIC_KEEPUP_PUBLIC", "1");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "key");
  vi.stubEnv("KEEPUP_GUEST_SECRET", "s");
  vi.stubGlobal("fetch", async (url: string | URL) => {
    const name = String(url).split("/rpc/")[1];
    asked.push(name);
    return Response.json(name === "generations_left" ? 7 : name === "give_back_generation" ? null : "ok");
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const generate = () =>
  POST(
    new Request("https://site.test/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ utterance: "a page", spec: EMPTY_SPEC, scope: null }),
    }),
  );

describe("a visitor's drawings", () => {
  it("counts one that was drawn, and says how many are left", async () => {
    reply.chunks = ["<main><h1>Hi</h1></main>"];
    const response = await generate();
    expect(response.headers.get(LEFT_HEADER)).toBe("7");
    await response.text();
    expect(asked).toEqual(["take_guest_generation", "generations_left"]);
  });

  it("gives back one that failed", async () => {
    reply.chunks = ["<main>", failureChunk("Keepup is very busy right now.")];
    await (await generate()).text();
    expect(asked).toEqual(["take_guest_generation", "generations_left", "give_back_generation"]);
  });

  it("shows the given-back one as still left", async () => {
    const turn = (text: string) =>
      runTurn({
        utterance: "x", spec: EMPTY_SPEC, scope: null, signal: new AbortController().signal,
        fetcher: async () => new Response(text, { headers: { [LEFT_HEADER]: "7" } }),
      });
    expect((await turn("<main><h1>Hi</h1></main>")).left).toBe(7);
    expect((await turn(failureChunk("Busy."))).left).toBe(8);
  });
});
