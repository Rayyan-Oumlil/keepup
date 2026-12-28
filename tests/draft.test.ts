import { describe, expect, it } from "vitest";
import { IDLE, reduceDraft, type DraftEvent, type DraftState } from "@/lib/voice/draft";

function play(events: DraftEvent[]) {
  let state: DraftState = IDLE;
  const commands: string[] = [];
  for (const event of events) {
    const step = reduceDraft(state, event);
    state = step.state;
    commands.push(...step.commands.map((c) => ("text" in c ? `${c.type}:${c.text}` : c.type)));
  }
  return { state, commands };
}

describe("draft while speaking", () => {
  it("promotes the draft when the final text matches it", () => {
    const { commands } = play([
      { type: "interim", text: "a pricing page" },
      { type: "pause" },
      { type: "final", text: "A pricing page." },
    ]);
    expect(commands).toEqual(["start-draft:a pricing page", "promote-draft"]);
  });
  it("throws the draft away when speech continues", () => {
    const { commands } = play([
      { type: "interim", text: "show a table" },
      { type: "pause" },
      { type: "interim", text: "show a table no cards" },
      { type: "final", text: "show a table no cards" },
    ]);
    expect(commands).toEqual(["start-draft:show a table", "abort-draft", "run:show a table no cards"]);
  });
  it("reruns when the final differs, and does not draft very short speech", () => {
    expect(play([{ type: "interim", text: "add a button" }, { type: "pause" }, { type: "final", text: "add a badge" }]).commands)
      .toEqual(["start-draft:add a button", "abort-draft", "run:add a badge"]);
    expect(play([{ type: "interim", text: "undo" }, { type: "pause" }, { type: "final", text: "undo" }]).commands)
      .toEqual(["run:undo"]);
  });
  it("cancel aborts and returns to idle; empty finals do nothing", () => {
    const { state, commands } = play([{ type: "interim", text: "a login form" }, { type: "pause" }, { type: "cancel" }, { type: "final", text: " " }]);
    expect(state).toEqual(IDLE);
    expect(commands).toEqual(["start-draft:a login form", "abort-draft"]);
  });
});
