import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHistory, type History } from "@/lib/history/tree";
import { createAutosaver, persistSession, type Save, type SaveState } from "@/lib/session/autosave";
import { createSession } from "@/lib/session/controller";
import { textContent } from "@/lib/spec/graph";
import { remove } from "@/lib/edit/element";
import { build, findKey } from "./helpers";

const named = (label: string): History => {
  const history = createHistory();
  return { ...history, nodes: [{ ...history.nodes[0], label }] };
};
const failure = (status?: number) => Object.assign(new Error("nope"), { status });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

/** A server that counts revisions, and fails with whatever is queued first. */
function setup(...failures: (Error | null)[]) {
  const written: { label: string; base: number }[] = [];
  const states: SaveState[] = [];
  let revision = 3;
  const save = vi.fn<Save>(async (history, base) => {
    const error = failures.shift();
    if (error) throw error;
    written.push({ label: history.nodes[0].label, base });
    return { revision: ++revision };
  });
  const saver = createAutosaver({ save, revision, onState: (s) => states.push(s), delayMs: 100, retryMs: 1000 });
  return { saver, save, written, states };
}

describe("autosaver", () => {
  it("saves only the latest change, then builds on the new revision", async () => {
    const { saver, written } = setup();
    saver.push(named("a"));
    saver.push(named("b"));
    expect(saver.dirty()).toBe(true);
    await tick(100);
    saver.push(named("c"));
    await tick(100);
    expect(written).toEqual([{ label: "b", base: 3 }, { label: "c", base: 4 }]);
    expect(saver.dirty()).toBe(false);
  });

  it("never runs two writes at once", async () => {
    let release = () => {};
    const bases: number[] = [];
    const saver = createAutosaver({
      revision: 0,
      onState: () => {},
      delayMs: 100,
      save: (_history, base) => {
        bases.push(base);
        return new Promise((resolve) => (release = () => resolve({ revision: base + 1 })));
      },
    });
    saver.push(named("a"));
    await tick(100);
    saver.push(named("b"));
    await tick(500);
    expect(bases).toEqual([0]);
    release();
    await tick();
    expect(bases).toEqual([0, 1]);
  });

  it("retries a failed write with growing pauses", async () => {
    const { saver, save, written, states } = setup(failure(), failure(500));
    saver.push(named("a"));
    await tick(100);
    expect(states.at(-1)).toBe("failed");
    await tick(1000);
    expect(save).toHaveBeenCalledTimes(2);
    await tick(1999);
    expect(save).toHaveBeenCalledTimes(2);
    await tick(1);
    expect(written).toEqual([{ label: "a", base: 3 }]);
    expect(states.at(-1)).toBe("saved");
  });

  it("stops writing when the project changed elsewhere", async () => {
    const { saver, save, states } = setup(failure(409));
    saver.push(named("a"));
    await tick(100);
    saver.push(named("b"));
    await tick(60_000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(states.at(-1)).toBe("conflict");
    expect(saver.dirty()).toBe(true);
  });

  it("does not repeat a request the server refused, until something changes", async () => {
    const { saver, save, written } = setup(failure(400));
    saver.push(named("a"));
    await tick(60_000);
    expect(save).toHaveBeenCalledTimes(1);
    saver.push(named("b"));
    await tick(100);
    expect(written.map((w) => w.label)).toEqual(["b"]);
  });

  it("can be waited on until what it holds is written", async () => {
    const { saver, written } = setup();
    saver.push(named("a"));
    await saver.settled();
    expect(written.map((w) => w.label)).toEqual(["a"]);
  });

  it("does not keep a waiter hanging when the write fails", async () => {
    const { saver, written } = setup(failure());
    saver.push(named("a"));
    await saver.settled();
    expect(written).toEqual([]);
    expect(saver.waiting()).toBe(true);
  });

  it("is not waiting on anything once another window has won", async () => {
    const { saver } = setup(failure(409));
    saver.push(named("a"));
    await saver.settled();
    expect(saver.waiting()).toBe(false);
  });

  it("writes at once when closed, and still retries until it is stored", async () => {
    const { saver, written } = setup(failure());
    saver.push(named("a"));
    saver.flush();
    await tick();
    expect(written).toEqual([]);
    await tick(1000);
    expect(written.map((w) => w.label)).toEqual(["a"]);
  });
});

describe("removing the only thing on the page", () => {
  it("records an empty screen instead of bringing the element back", () => {
    const solo = build("<main><h1>Solo</h1></main>");
    const session = createSession({ fetcher: async () => new Response(""), initial: solo });
    session.apply((current) => remove(current, findKey(solo, "main")), "Remove");
    const { history } = session.getState();
    expect(history.nodes).toHaveLength(2);
    expect(textContent(history.nodes[1].spec, history.nodes[1].spec.root)).toBe("");
  });
});

describe("leaving a project in the middle of a screen", () => {
  it("stores what had arrived", async () => {
    const reply = new ReadableStream<Uint8Array>({
      start: (controller) => controller.enqueue(new TextEncoder().encode("<main><h1>Half</h1>")),
    });
    const session = createSession({ fetcher: async () => new Response(reply) });
    const stored: History[] = [];
    const saver = createAutosaver({
      revision: 0,
      onState: () => {},
      save: async (history, base) => (stored.push(history), { revision: base + 1 }),
    });
    const detach = persistSession(session, saver);

    void session.submit("a landing page");
    await tick(50);
    detach();
    await tick();

    const last = stored.at(-1);
    const spec = last?.nodes[last.current].spec;
    expect(spec && textContent(spec, spec.root)).toBe("Half");
  });
});
