import { describe, expect, it } from "vitest";
import { commit, createHistory, currentSpec, HISTORY_LIMITS, undo } from "@/lib/history/tree";
import { historySchema, specSchema } from "@/lib/spec/schema";
import { LIMITS } from "@/lib/spec/limits";
import { build } from "./helpers";

describe("anything the parser draws can be saved", () => {
  it.each([
    ["a huge data image", `<img src="data:image/png;base64,${"A".repeat(9000)}" alt="x">`],
    ["a huge vector path", `<svg viewBox="0 0 1 1"><path d="${"M0 0 ".repeat(2000)}"></path></svg>`],
    ["a huge class list", `<div class="${"p-1 ".repeat(3000)}">x</div>`],
    ["a very long list", `<ul>${"<li>a</li>".repeat(LIMITS.children + 20)}</ul>`],
    ["very long text", `<p>${"word ".repeat(3000)}</p>`],
    ["too many top-level sections", "<section>a</section>".repeat(LIMITS.children + 20)],
  ])("%s", (_name, html) => {
    expect(specSchema.safeParse(build(html)).success).toBe(true);
  });
});

describe("history stays small enough to save", () => {
  const page = (i: number, size = 10) => build(`<main><h1>${i}</h1><p>${"x".repeat(size)}</p></main>`);

  it("forgets the oldest steps beyond the count limit", () => {
    let history = createHistory();
    for (let i = 0; i < HISTORY_LIMITS.nodes + 30; i += 1) history = commit(history, page(i), `step ${i}`);
    expect(history.nodes).toHaveLength(HISTORY_LIMITS.nodes);
    expect(history.nodes.at(-1)?.label).toBe(`step ${HISTORY_LIMITS.nodes + 29}`);
    expect(history.current).toBe(HISTORY_LIMITS.nodes - 1);
    expect(historySchema.safeParse(history).success).toBe(true);
    expect(history.nodes[0].parent).toBeNull();
    expect(currentSpec(undo(history))).toBe(history.nodes[history.current - 1].spec);
  });

  it("forgets old steps of large screens, never the current one", () => {
    let history = createHistory();
    const big = Math.floor(HISTORY_LIMITS.chars / 4);
    for (let i = 0; i < 10; i += 1) {
      const spec = build(`<main>${`<p>${"x".repeat(7000)}</p>`.repeat(Math.ceil(big / 7000))}<h1>${i}</h1></main>`);
      history = commit(history, spec, `step ${i}`);
    }
    expect(JSON.stringify(history).length).toBeLessThan(HISTORY_LIMITS.chars * 1.2);
    expect(history.nodes.at(-1)?.label).toBe("step 9");
  }, 30_000);
});
