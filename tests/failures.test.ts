import { describe, expect, it } from "vitest";
import { ClaudeCodeError } from "@/lib/model/claude/error";
import { explainResult, inAbout } from "@/lib/model/claude/explain";
import { explain } from "@/lib/model/source";

const now = Date.parse("2026-12-29T17:15:00Z");
const later = (minutes: number) => (now + minutes * 60_000) / 1000;

describe("a wait, in words that hold in any time zone", () => {
  it.each([
    [0.2, "in about a minute"],
    [-5, "in about a minute"],
    [25, "in about 25 minutes"],
    [100, "in about 2 hours"],
    [60 * 50, "in about 2 days"],
  ])("%s minutes", (minutes, words) => expect(inAbout(later(minutes), now)).toBe(words));
});

describe("what a visitor of the hosted site is told", () => {
  const owner = /claude|plan|settings|server log|api key|provider/i;

  it("gives the wait when the model is out of reach for now", () => {
    const error = explainResult("You've hit your limit", later(25), now);
    expect(explain(error, false)).toBe("Your Claude plan limit is reached. Try again in about 25 minutes.");
    expect(explain(error, true)).toBe("Keepup is very busy right now. Try again in about 25 minutes.");
  });

  it("keeps the reasons that are about the request", () => {
    const cut = "The reply hit the length limit and was cut off.";
    expect(explain(new ClaudeCodeError(cut, cut), true)).toBe(cut);
  });

  it.each([
    explainResult("Not logged in · Please run /login", null, now),
    explainResult("unknown model", null, now),
    new ClaudeCodeError("Claude Code was not found."),
    new Error("anything"),
  ])("never names what only the owner can fix: %s", (error) => {
    expect(explain(error, true)).not.toMatch(owner);
    expect(explain(error, true)).toMatch(/try again/i);
  });
});
