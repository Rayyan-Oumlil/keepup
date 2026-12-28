import { describe, expect, it } from "vitest";
import { canRedo, canUndo, commit, createHistory, currentSpec, goto, redo, undo } from "@/lib/history/tree";
import { EMPTY_SPEC } from "@/lib/spec/types";
import { pricing } from "./fixtures";

const other = { ...pricing, root: "title" };

describe("history tree", () => {
  it("commits, undoes and redoes without mutating earlier states", () => {
    const h0 = createHistory();
    const h1 = commit(h0, pricing, "one");
    const h2 = commit(h1, other, "two");
    expect(currentSpec(h2)).toBe(other);
    expect(currentSpec(undo(h2))).toBe(pricing);
    expect(currentSpec(undo(undo(h2)))).toBe(EMPTY_SPEC);
    expect(currentSpec(redo(undo(h2)))).toBe(other);
    expect(h0.nodes).toHaveLength(1);
  });
  it("keeps the old branch when committing after undo", () => {
    const h = commit(commit(createHistory(), pricing, "a"), other, "b");
    const branched = commit(undo(h), { ...pricing, root: "plans" }, "c");
    expect(branched.nodes).toHaveLength(4);
    expect(currentSpec(goto(branched, 2))).toBe(other);
    expect(currentSpec(redo(undo(branched))).root).toBe("plans");
  });
  it("is a no-op at the ends and for unknown ids", () => {
    const h = createHistory();
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
    expect(goto(h, 9)).toBe(h);
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);
  });
});
