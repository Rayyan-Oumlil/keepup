export type DraftState =
  | { status: "idle" }
  | { status: "listening"; text: string }
  | { status: "drafting"; text: string };

export type DraftEvent =
  | { type: "interim"; text: string }
  | { type: "pause" }
  | { type: "final"; text: string }
  | { type: "cancel" };

export type DraftCommand =
  | { type: "start-draft"; text: string }
  | { type: "abort-draft" }
  | { type: "promote-draft" }
  | { type: "run"; text: string };

type Step = { state: DraftState; commands: DraftCommand[] };

export const IDLE: DraftState = { status: "idle" };
const MIN_WORDS = 3;

const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const same = (a: string, b: string) => normalize(a) === normalize(b);

/** Decides when to start, drop or keep a draft built from unfinished speech. */
export function reduceDraft(state: DraftState, event: DraftEvent): Step {
  const drafting = state.status === "drafting";
  const abort: DraftCommand[] = drafting ? [{ type: "abort-draft" }] : [];

  switch (event.type) {
    case "interim":
      if (drafting && same(state.text, event.text)) return { state, commands: [] };
      return { state: { status: "listening", text: event.text }, commands: abort };
    case "pause": {
      if (state.status !== "listening" || normalize(state.text).split(" ").length < MIN_WORDS) {
        return { state, commands: [] };
      }
      return { state: { status: "drafting", text: state.text }, commands: [{ type: "start-draft", text: state.text }] };
    }
    case "final": {
      if (!normalize(event.text)) return { state: IDLE, commands: abort };
      if (drafting && same(state.text, event.text)) return { state: IDLE, commands: [{ type: "promote-draft" }] };
      return { state: IDLE, commands: [...abort, { type: "run", text: event.text.trim() }] };
    }
    case "cancel":
      return { state: IDLE, commands: abort };
  }
}
