import { describe, expect, it } from "vitest";
import { currentSpec } from "@/lib/history/tree";
import { createSession } from "@/lib/session/controller";
import type { Fetcher } from "@/lib/session/runTurn";
import { failureChunk } from "@/lib/session/wire";
import { build, findKey, textOf } from "./helpers";

const page = build("<main><h1>Pricing</h1><p>Pick a plan</p><button>Start</button></main>");
const title = findKey(page, "h1");
const para = findKey(page, "p");
const tick = () => new Promise((r) => setTimeout(r, 5));

/** Each call stays open until the test answers it, so the order of work is visible. */
function manual() {
  const calls: { utterance: string; scope: string | null; answer: (text: string) => void }[] = [];
  const fetcher: Fetcher = async (body, signal) =>
    new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          signal.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")));
          calls.push({
            utterance: body.utterance,
            scope: body.scope,
            answer: (text) => (controller.enqueue(new TextEncoder().encode(text)), controller.close()),
          });
        },
      }),
    );
  return { fetcher, calls };
}

const setup = () => {
  const model = manual();
  const session = createSession({ fetcher: model.fetcher, initial: page });
  const labels = () => session.getState().history.nodes.map((n) => n.label).slice(1);
  return { ...model, session, labels, spec: () => currentSpec(session.getState().history) };
};

const retitle = `<kp-edit target="${title}"><h1>Plans</h1></kp-edit>`;
const reword = `<kp-edit target="${para}"><p>Choose one</p></kp-edit>`;

describe("asking again while it is still drawing", () => {
  it("runs the second request after the first, and loses neither", async () => {
    const { session, calls, labels, spec } = setup();
    void session.submit("rework the heading");
    void session.submit("reword the intro");
    await tick();
    expect(calls.map((c) => c.utterance)).toEqual(["rework the heading"]);
    expect(session.getState().queued).toEqual(["reword the intro"]);
    calls[0].answer(retitle);
    await tick();
    expect(calls.map((c) => c.utterance)).toEqual(["rework the heading", "reword the intro"]);
    expect(session.getState().queued).toEqual([]);
    calls[1].answer(reword);
    await tick();
    expect(labels()).toEqual(["rework the heading", "reword the intro"]);
    expect(textOf(spec(), spec().root)).toContain("Plans");
    expect(textOf(spec(), spec().root)).toContain("Choose one");
  });

  it("keeps the element that was selected when the queued request was typed", async () => {
    const { session, calls } = setup();
    void session.submit("rework the heading");
    session.select(para);
    void session.submit("say it in a friendlier way");
    session.select(null);
    await tick();
    calls[0].answer(retitle);
    await tick();
    expect(calls[1].scope).toBe(para);
  });

  it("can take a request back out of the line", async () => {
    const { session, calls } = setup();
    void session.submit("rework the heading");
    void session.submit("reword the intro");
    session.unqueue(0);
    await tick();
    calls[0].answer(retitle);
    await tick();
    expect(calls).toHaveLength(1);
  });

  it("stop ends the current one and goes on to the next", async () => {
    const { session, calls } = setup();
    void session.submit("rework the heading");
    void session.submit("reword the intro");
    await tick();
    session.stop();
    await tick();
    expect(calls.map((c) => c.utterance)).toEqual(["rework the heading", "reword the intro"]);
    session.stop();
  });

  it("gives the waiting requests back when the model fails", async () => {
    const { session, calls } = setup();
    void session.submit("rework the heading");
    void session.submit("reword the intro");
    await tick();
    calls[0].answer(failureChunk("Your Claude plan limit is reached."));
    await tick();
    expect(calls).toHaveLength(1);
    expect(session.getState()).toMatchObject({ queued: [], returned: { text: "reword the intro" } });
  });

  it("undo while drawing gives the waiting requests back instead of running them", async () => {
    const { session, calls } = setup();
    void session.submit("rework the heading");
    void session.submit("reword the intro");
    void session.submit("undo");
    await tick();
    expect(calls).toHaveLength(1);
    expect(session.getState()).toMatchObject({ working: false, queued: [], returned: { text: "reword the intro" } });
  });
});

describe("what you are told when part of a reply is unusable", () => {
  it("says it in plain words, not in the reply format", async () => {
    const { session, calls } = setup();
    const running = session.submit("freshen things up");
    await tick();
    calls[0].answer(`${retitle}<p>loose</p>`);
    await running;
    const notice = session.getState().notice?.text ?? "";
    expect(notice).toBe("Part of the reply could not be used.");
  });
});

