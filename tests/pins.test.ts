import { describe, expect, it } from "vitest";
import { createDocumentStream } from "@/lib/html/stream";
import { demoReply } from "@/lib/model/demo";
import { buildUserPrompt } from "@/lib/model/prompt";
import { tierFor } from "@/lib/model/tier";
import { createSession } from "@/lib/session/controller";
import { togglePin, MAX_PINS } from "@/lib/session/pins";
import { generateRequestSchema, type GenerateRequest } from "@/lib/session/request";
import { textContent } from "@/lib/spec/graph";
import type { Spec } from "@/lib/spec/types";

const SPEC: Spec = {
  root: "root",
  elements: {
    root: { type: "#root", props: {}, children: ["main"] },
    main: { type: "main", props: {}, children: ["h", "b", "c"] },
    h: { type: "h1", props: { class: "text-4xl" }, children: ["ht"] },
    ht: { type: "#text", props: { text: "Title" }, children: [] },
    b: { type: "button", props: { class: "px-4 py-2 bg-primary" }, children: ["bt"] },
    bt: { type: "#text", props: { text: "Start" }, children: [] },
    c: { type: "p", props: { class: "text-base" }, children: ["ct"] },
    ct: { type: "#text", props: { text: "Body" }, children: [] },
  },
};

const cls = (spec: Spec, key: string) => spec.elements[key]?.props.class ?? "";

describe("togglePin", () => {
  it("adds, removes and stops at the limit", () => {
    expect(togglePin([], "h")).toEqual(["h"]);
    expect(togglePin(["h"], "b")).toEqual(["h", "b"]);
    expect(togglePin(["h", "b"], "h")).toEqual(["b"]);
    const full = ["1", "2", "3", "4", "5"];
    expect(full).toHaveLength(MAX_PINS);
    expect(togglePin(full, "6")).toEqual(full);
  });
});

describe("the parser with pins", () => {
  const run = (reply: string) => {
    const stream = createDocumentStream(SPEC, null, ["h", "b"]);
    stream.push(reply);
    stream.end();
    return stream;
  };

  it("changes pinned elements", () => {
    const stream = run('<kp-edit target="h" mode="attrs" class="text-6xl"></kp-edit><kp-edit target="b"><button>Go</button></kp-edit>');
    expect(cls(stream.spec(), "h")).toBe("text-6xl");
    expect(textContent(stream.spec(), "b")).toBe("Go");
    expect(stream.problems()).toEqual([]);
  });

  it.each([
    ['<kp-edit target="c" mode="remove"></kp-edit>', /outside the selection/],
    ['<kp-edit target="main" mode="append"><p>x</p></kp-edit>', /outside the selection/],
    ['<kp-theme theme="ink"></kp-theme>', /theme cannot change/],
    ["<kp-page><h1>new</h1></kp-page>", /cannot replace the page/],
    ["<h1>loose</h1>", /wrap changes/],
  ])("refuses %s", (reply, reason) => {
    const stream = run(reply);
    expect(stream.applied()).toBe(0);
    expect(stream.problems().join(" ")).toMatch(reason);
    expect(stream.spec()).toEqual(SPEC);
  });
});

describe("the request with pins", () => {
  const request: GenerateRequest = { utterance: "add a badge to 1 and 2", spec: SPEC, scope: null, pins: ["h", "b"] };

  it("is validated", () => {
    expect(generateRequestSchema.safeParse(request).success).toBe(true);
    expect(generateRequestSchema.safeParse({ ...request, pins: ["h"] }).success).toBe(false);
    expect(generateRequestSchema.safeParse({ ...request, pins: ["1", "2", "3", "4", "5", "6"] }).success).toBe(false);
  });

  it("goes to the edit model", () => {
    expect(tierFor(request)).toBe("edit");
  });

  it("tells the model which number is which", () => {
    const prompt = buildUserPrompt(request);
    expect(prompt).toContain('1 = data-k="h"');
    expect(prompt).toContain('2 = data-k="b"');
    expect(prompt).toContain("<kp-edit");
  });

  it("is answered by the demo model on every pin", () => {
    const reply = demoReply(request);
    expect(reply).toContain('target="h"');
    expect(reply).toContain('target="b"');
  });
});

describe("the session with pins", () => {
  const never = () => Promise.reject(new Error("no model in this test"));

  it("collects pins and clears them on a plain click", () => {
    const session = createSession({ fetcher: never, initial: SPEC });
    session.select("h");
    session.select("b", true);
    expect(session.getState()).toMatchObject({ selected: "h", also: ["b"] });
    session.select("h", true);
    expect(session.getState()).toMatchObject({ selected: "b", also: [] });
    session.select("c");
    expect(session.getState()).toMatchObject({ selected: "c", also: [] });
    session.select(null);
    expect(session.getState()).toMatchObject({ selected: null, also: [] });
  });

  it("keeps the pins when a Shift+click lands on nothing", () => {
    const session = createSession({ fetcher: never, initial: SPEC });
    session.select("h");
    session.select("b", true);
    session.select(null, true);
    expect(session.getState()).toMatchObject({ selected: "h", also: ["b"] });
  });

  it("records a change to two pins as one step and keeps them pinned", async () => {
    const reply = '<kp-edit target="h" mode="attrs" class="text-6xl"></kp-edit><kp-edit target="b" mode="attrs" class="px-8"></kp-edit>';
    const session = createSession({ fetcher: async () => new Response(reply), initial: SPEC });
    session.select("h");
    session.select("b", true);
    await session.submit("make 1 bigger and 2 wider");
    const { history, selected, also } = session.getState();
    expect(history.nodes).toHaveLength(2);
    expect([selected, also]).toEqual(["h", ["b"]]);
  });

  it("sends the pins to the model", async () => {
    let body: GenerateRequest | undefined;
    const session = createSession({
      initial: SPEC,
      fetcher: async (sent) => {
        body = sent;
        return new Response('<kp-edit target="h" mode="attrs" class="italic"></kp-edit>');
      },
    });
    session.select("h");
    session.select("b", true);
    await session.submit("make 1 match 2");
    expect(body?.pins).toEqual(["h", "b"]);
    expect(cls(session.getState().history.nodes[1].spec, "h")).toBe("italic");
  });
});
