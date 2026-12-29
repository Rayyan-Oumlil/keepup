import { describe, expect, it } from "vitest";
import { buildUserPrompt } from "@/lib/model/prompt";
import type { GenerateRequest } from "@/lib/session/request";
import { drawVersions, type Version } from "@/lib/session/versions";
import { failureChunk, LEFT_HEADER } from "@/lib/session/wire";
import { EMPTY_SPEC } from "@/lib/spec/types";

describe("three versions of one request", () => {
  it("draws each in its own direction, and one failing leaves the others", async () => {
    const asked: GenerateRequest[] = [];
    let versions: Version[] = [];
    let left = 0;
    await drawVersions({
      text: "a bakery",
      signal: new AbortController().signal,
      onChange: (next) => (versions = next),
      onLeft: (n) => (left = n),
      fetcher: async (body) => {
        asked.push(body);
        const text = body.variant === 2 ? failureChunk("Busy.") : `<main><h1>${body.variant}</h1></main>`;
        return new Response(text, { headers: { [LEFT_HEADER]: String(20 - body.variant!) } });
      },
    });
    expect(asked.map((body) => body.variant)).toEqual([1, 2, 3]);
    expect(new Set(asked.map(buildUserPrompt)).size).toBe(3);
    expect(versions.map((v) => [v.working, v.error])).toEqual([[false, null], [false, "Busy."], [false, null]]);
    expect(left).toBe(17);
  });

  it("says nothing about versions for an ordinary request", () => {
    expect(buildUserPrompt({ utterance: "x", spec: EMPTY_SPEC, scope: null })).not.toContain("version");
  });
});
