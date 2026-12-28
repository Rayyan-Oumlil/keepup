import { describe, expect, it } from "vitest";
import { resize } from "@/lib/edit/element";
import { currentSpec } from "@/lib/history/tree";
import { demoReply } from "@/lib/model/demo";
import { createSession } from "@/lib/session/controller";
import type { Fetcher } from "@/lib/session/runTurn";
import { withTheme } from "@/lib/theme/apply";
import { build, findKey, textOf } from "./helpers";

const page = build(
  '<main><h1>Pricing</h1><div class="grid"><div class="card"><h3>Free</h3><button>Start</button></div><div class="card"><h3>Pro</h3><button>Upgrade</button></div></div></main>',
);
const title = findKey(page, "h1");
const grid = findKey(page, "div", "FreeStartProUpgrade");
const free = findKey(page, "div", "FreeStart");
const pro = findKey(page, "div", "ProUpgrade");
const upgradeButton = findKey(page, "button", "Upgrade");

const demo: Fetcher = async (body) => new Response(demoReply(body));
const setup = (fetcher: Fetcher = demo) => createSession({ fetcher, initial: page });
const spec = (s: ReturnType<typeof setup>) => currentSpec(s.getState().history);
const tick = () => new Promise((r) => setTimeout(r, 5));
const retitle = `<kp-edit target="${title}"><h1>Plans</h1></kp-edit>`;

/** A response that stays open until `release` is called. */
function held(first: string, calls: string[] = []) {
  let release = () => {};
  const fetcher: Fetcher = async (body, signal) => {
    calls.push(body.utterance);
    return new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(first));
          release = () => controller.close();
          signal.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")));
        },
      }),
    );
  };
  return { fetcher, release: () => release() };
}

const say = (session: ReturnType<typeof setup>, text: string) => {
  session.speech({ type: "interim", text });
  session.speech({ type: "pause" });
};

describe("session", () => {
  it("records a one-press change without the model, and undoes it", () => {
    const session = setup(async () => {
      throw new Error("model must not be called");
    });
    session.apply((current) => resize(current, pro, 1), "Bigger");
    expect(spec(session)).not.toBe(page);
    session.undo();
    expect(spec(session)).toBe(page);
    session.redo();
    expect(spec(session)).not.toBe(page);
  });

  it("commits one history step per model turn", async () => {
    const session = setup();
    await session.submit("a login form");
    expect(session.getState().history.nodes).toHaveLength(2);
    expect(session.getState()).toMatchObject({ working: false, preview: null });
    expect(session.getState().lastTurn).toMatchObject({ applied: 1 });
  });

  it("shows errors and leaves the screen alone", async () => {
    const session = setup();
    await session.submit("translate this into French please");
    expect(session.getState().notice).toMatchObject({ kind: "error" });
    expect(session.getState().history.nodes).toHaveLength(1);
  });

  it("stop keeps what already arrived", async () => {
    const stream = held(retitle);
    const session = setup(stream.fetcher);
    const turn = session.submit("rework the page");
    await tick();
    expect(textOf(session.getState().preview!, title)).toBe("Plans");
    session.stop();
    await turn;
    expect(textOf(spec(session), title)).toBe("Plans");
    expect(session.getState().working).toBe(false);
  });

  it("restyles what a running turn has drawn, instead of undoing it", async () => {
    const stream = held(retitle);
    const session = setup(stream.fetcher);
    const turn = session.submit("rework the page");
    await tick();
    session.apply((current) => withTheme(current, { theme: "ink" }), "Dark");
    await turn;
    expect(textOf(spec(session), title)).toBe("Plans");
    expect(spec(session).elements[spec(session).root].props.theme).toBe("ink");
    expect(session.getState().history.nodes).toHaveLength(3);
  });

  it("offers to run a failed request again, until something works", async () => {
    const session = setup();
    await session.submit("translate this into French please");
    expect(session.getState().retry).toEqual({ text: "translate this into French please" });
    await session.submit("make it green");
    expect(session.getState().retry).toBeNull();
  });

  it("jumps to the step that was asked for when old steps are dropped on the way", async () => {
    const stream = held(retitle);
    const session = setup(stream.fetcher);
    for (let i = 1; i < 200; i += 1) session.apply(build(`<main><h1>Step ${i}</h1></main>`), `step ${i}`);
    const turn = session.submit("rework the page");
    await tick();
    session.goto(5);
    await turn;
    const { history } = session.getState();
    expect(history.nodes[history.current].label).toBe("step 5");
  });

  it("navigates the selection between elements", () => {
    const session = setup();
    session.select(pro);
    session.navigate("parent");
    expect(session.getState().selected).toBe(grid);
    session.navigate("child");
    expect(session.getState().selected).toBe(free);
    session.navigate("next");
    expect(session.getState().selected).toBe(pro);
  });

  it("forgets the selection when the element is deleted", async () => {
    const session = setup(async () => new Response(`<kp-edit target="${pro}" mode="remove"></kp-edit>`));
    session.select(pro);
    await session.submit("delete this");
    expect(spec(session).elements[pro]).toBeUndefined();
    expect(spec(session).elements[upgradeButton]).toBeUndefined();
    expect(session.getState().selected).toBeNull();
  });

  it("records a screen made without a model", () => {
    const session = setup();
    const imported = build("<main><h1>Imported</h1></main>");
    session.apply(imported, "Imported HTML");
    expect(textOf(spec(session), spec(session).root)).toBe("Imported");
    expect(session.getState().history.nodes.at(-1)?.label).toBe("Imported HTML");
    session.undo();
    expect(spec(session)).toBe(page);
  });

  it("opens on a saved history", async () => {
    const first = setup();
    await first.submit("a login form");
    const again = createSession({ fetcher: demo, history: first.getState().history });
    expect(again.getState().history.nodes).toHaveLength(2);
    again.undo();
    expect(currentSpec(again.getState().history)).toBe(page);
  });
});

describe("drafting from speech", () => {
  it("shows a draft without recording it, then keeps it", async () => {
    const session = setup();
    say(session, "make it green");
    await tick();
    expect(session.getState()).toMatchObject({ drafting: true });
    expect(session.getState().preview).not.toBeNull();
    expect(session.getState().history.nodes).toHaveLength(1);
    session.speech({ type: "final", text: "Make it green." });
    expect(session.getState().history.nodes).toHaveLength(2);
    expect(session.getState()).toMatchObject({ drafting: false, preview: null, draftStats: { started: 1, discarded: 0 } });
  });

  it("does not spend the design model on a half-spoken new screen", async () => {
    const calls: string[] = [];
    const session = createSession({ fetcher: held("", calls).fetcher });
    say(session, "a login");
    await tick();
    expect(calls).toEqual([]);
    session.speech({ type: "final", text: "a login form" });
    await tick();
    expect(calls).toEqual(["a login form"]);
    session.stop();
  });

  it("keeps a draft that is still streaming when the speech ends", async () => {
    const stream = held(retitle);
    const session = setup(stream.fetcher);
    say(session, "rework the page");
    await tick();
    session.speech({ type: "final", text: "rework the page" });
    expect(session.getState().drafting).toBe(false);
    stream.release();
    await tick();
    expect(textOf(spec(session), title)).toBe("Plans");
  });

  it("drops the draft when speech continues", async () => {
    const stream = held(retitle);
    const session = setup(stream.fetcher);
    say(session, "rework the page");
    await tick();
    session.speech({ type: "interim", text: "rework the page no wait" });
    await tick();
    expect(session.getState()).toMatchObject({ preview: null, drafting: false, draftStats: { discarded: 1 } });
    expect(spec(session)).toBe(page);
  });

  it("never records a cancelled draft", async () => {
    const session = setup();
    say(session, "make it green");
    await tick();
    session.speech({ type: "cancel" });
    expect(session.getState().preview).toBeNull();
    expect(session.getState().history.nodes).toHaveLength(1);
  });

  it("never drafts a command, and runs it when the speech ends", () => {
    const session = setup();
    session.apply(build("<main><h1>Imported</h1></main>"), "Imported HTML");
    say(session, "go back");
    expect(spec(session)).not.toBe(page);
    session.speech({ type: "final", text: "go back" });
    expect(spec(session)).toBe(page);
  });
});

describe("voice after the user takes over", () => {
  it("ignores the rest of a stopped utterance", async () => {
    const calls: string[] = [];
    const session = setup(held("", calls).fetcher);
    say(session, "rework the whole page");
    await tick();
    session.stop();
    session.speech({ type: "final", text: "rework the whole page" });
    await tick();
    expect(calls).toHaveLength(1);
    say(session, "a second request now");
    await tick();
    expect(calls).toHaveLength(2);
  });

  it("does not let a draft cut off a running request", async () => {
    const calls: string[] = [];
    const session = setup(held(retitle, calls).fetcher);
    void session.submit("rework the page");
    await tick();
    say(session, "make the button red");
    say(session, "and add a footer");
    expect(session.getState()).toMatchObject({ working: true, drafting: false });
    expect(calls).toEqual(["rework the page"]);
    session.stop();
  });

  it("keeps a draft the user clicks on", async () => {
    const calls: string[] = [];
    const session = setup(held(retitle, calls).fetcher);
    say(session, "rework the page");
    await tick();
    session.select(title);
    session.speech({ type: "final", text: "rework the page" });
    await tick();
    expect(session.getState()).toMatchObject({ drafting: false, selected: title });
    expect(calls).toHaveLength(1);
    session.stop();
    expect(textOf(spec(session), title)).toBe("Plans");
  });
});
