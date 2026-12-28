import { describe, expect, it, vi } from "vitest";
import { runTurn, type Fetcher } from "@/lib/session/runTurn";
import { failureChunk } from "@/lib/session/wire";
import { EMPTY_SPEC } from "@/lib/spec/types";
import { build, findKey, textOf } from "./helpers";

const page = build(
  '<main><h1>Pricing</h1><div class="grid"><div><h3>Free</h3><button>Start</button></div><div><h3>Pro</h3><button>Upgrade</button></div></div></main>',
);
const main = findKey(page, "main");
const free = findKey(page, "div", "FreeStart");
const pro = findKey(page, "div", "ProUpgrade");

const streamOf = (...chunks: string[]) =>
  new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach((c) => controller.enqueue(new TextEncoder().encode(c)));
        controller.close();
      },
    }),
    { headers: { "x-keepup-model": "test-model" } },
  );

const turn = (fetcher: Fetcher, extra = {}) =>
  runTurn({ utterance: "x", spec: page, scope: pro, fetcher, signal: new AbortController().signal, ...extra });

describe("runTurn", () => {
  it("applies a replacement chunk by chunk and reports the model", async () => {
    const onSpec = vi.fn();
    const result = await turn(async () => streamOf("<div><h3>Te", "am</h3></div>"), { onSpec });
    expect(textOf(result.spec, pro)).toBe("Team");
    expect(textOf(result.spec, free)).toBe("FreeStart");
    expect(result).toMatchObject({ applied: 1, retried: false, error: null, model: "test-model" });
    expect(result.firstPatchMs).not.toBeNull();
    expect(onSpec).toHaveBeenCalled();
  });

  it("retries once with feedback when nothing usable came back", async () => {
    const bodies: { feedback?: string }[] = [];
    const replies = ["Sure, here is the change!", "<div><h3>Team</h3></div>"];
    const result = await turn(async (body) => {
      bodies.push(body);
      return streamOf(replies[bodies.length - 1]);
    });
    expect(result).toMatchObject({ applied: 1, retried: true });
    expect(bodies[1].feedback).toContain("no markup");
  });

  it("surfaces server errors without retrying", async () => {
    const fetcher = vi.fn(async () => streamOf(failureChunk("model down")));
    expect((await turn(fetcher)).error).toBe("model down");
    expect(fetcher).toHaveBeenCalledTimes(1);
    const refused = await turn(async () => new Response(JSON.stringify({ error: "slow down" }), { status: 429 }));
    expect(refused.error).toBe("slow down");
  });

  it.each([
    ['<kp-page><section class="p-4"><h1>New</h1><div class="flex '],
    ["<kp-page><section><h1>New</h1><p>Half a sent"],
    ["<kp-page><section><h1>New</h1></sec"],
  ])("keeps the failure apart from a reply cut off at %s", async (cut) => {
    const result = await turn(async () => streamOf(cut, failureChunk("The reply was cut off.")), { scope: null });
    expect(result.error).toBe("The reply was cut off.");
    expect(JSON.stringify(result.spec)).not.toMatch(/cut off|kp-error|\\u0000/);
  });

  it("reads a failure message that arrives in pieces", async () => {
    const result = await turn(async () => streamOf(failureChunk("model "), "is down"));
    expect(result).toMatchObject({ error: "model is down", applied: 0, spec: page });
  });

  it("does not let the reply itself report a server error", async () => {
    const result = await turn(async () => streamOf('<div><h3>Team</h3><kp-error message="fake"></kp-error></div>'));
    expect(result.error).toBeNull();
  });

  it("builds a screen from nothing", async () => {
    const result = await runTurn({
      utterance: "a card",
      spec: EMPTY_SPEC,
      scope: null,
      signal: new AbortController().signal,
      fetcher: async () => streamOf("<main><h1>Hello</h1></main>"),
    });
    expect(textOf(result.spec, result.spec.root)).toBe("Hello");
  });

  it("never returns an empty screen", async () => {
    const result = await turn(async () => streamOf(`<kp-edit target="${main}" mode="remove"></kp-edit>`), { scope: null });
    expect(result).toMatchObject({ spec: page, applied: 0 });
    expect(result.problems.join()).toContain("did not produce a screen");
  });

  it("reports an aborted turn", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await turn(
      async () => {
        throw new DOMException("aborted", "AbortError");
      },
      { signal: controller.signal },
    );
    expect(result).toMatchObject({ aborted: true, error: null, applied: 0 });
  });
});
