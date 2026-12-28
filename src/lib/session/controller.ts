import { tierFor } from "@/lib/model/tier";
import { canRedo, canUndo, commit, createHistory, currentSpec, goto, redo, undo, type History } from "@/lib/history/tree";
import { changedElement, finalizeSpec, parentOf } from "@/lib/spec/graph";
import { specSchema } from "@/lib/spec/schema";
import { isEmptySpec, TEXT, type Spec } from "@/lib/spec/types";
import { IDLE, reduceDraft, type DraftEvent, type DraftState } from "@/lib/voice/draft";
import { togglePin } from "./pins";
import type { GenerateRequest, ReferenceImage } from "./request";
import { runTurn, type Fetcher, type TurnResult } from "./runTurn";

export type TurnStats = {
  firstPatchMs: number | null;
  totalMs: number;
  applied: number;
  blocked: number;
  retried: boolean;
  model: string | null;
};

export type Notice = { kind: "info" | "error"; text: string };

export type Request = { text: string; images?: ReferenceImage[] };

export type SessionState = {
  history: History;
  /** What is on screen while a turn has not been recorded yet. */
  preview: Spec | null;
  working: boolean;
  drafting: boolean;
  selected: string | null;
  /** Elements pinned in addition to the selected one; it is number 1, these follow. */
  also: string[];
  notice: Notice | null;
  /** The request behind the latest failed turn, to run again. */
  retry: Request | null;
  lastTurn: TurnStats | null;
  /** Requests typed while a screen was being drawn, run in order afterwards. */
  queued: string[];
  /** Queued requests that will not run, handed back so nothing typed is lost. */
  returned: { id: number; text: string } | null;
  draftStats: { started: number; discarded: number };
};

export const pinsOf = ({ selected, also }: Pick<SessionState, "selected" | "also">): string[] =>
  selected ? [selected, ...also] : [];

export type Direction = "parent" | "child" | "next" | "prev";

type Turn = {
  controller: AbortController;
  label: string;
  images?: ReferenceImage[];
  target: string | null;
  draft: boolean;
  done: boolean;
  spec: Spec | null;
};

/** What the model is told to work on, and what "this" or "it" may mean. */
type Aim = Pick<GenerateRequest, "scope" | "pins" | "pointer" | "recent">;

/** What was picked when a request was typed, which may differ from what is picked when it runs. */
type Picked = { selected: string | null; also: string[]; hovered: string | null };

type Waiting = Request & { picked: Picked };

/** The parser's reasons are written for the model's retry; only the selection one means something to a person. */
const blockedText = (problems: string[]) =>
  problems.some((p) => p.includes("selection")) ? "Only what you selected was changed." : "Part of the reply could not be used.";

/** The only words the app reads itself. Everything else is for the model. */
const COMMANDS = [
  ["undo", /^(undo( that)?|go back)[.!]?$/i],
  ["redo", /^redo( that)?[.!]?$/i],
  ["stop", /^(stop|cancel|arrête|annule)[.!]?$/i],
] as const;
const commandOf = (utterance: string) => COMMANDS.find(([, words]) => words.test(utterance.trim()))?.[0];

type SessionOptions = { fetcher: Fetcher; initial?: Spec; history?: History };

export function createSession({ fetcher, initial, history: saved }: SessionOptions) {
  let state: SessionState = {
    history: saved ?? createHistory(initial),
    preview: null,
    working: false,
    drafting: false,
    selected: null,
    also: [],
    notice: null,
    retry: null,
    lastTurn: null,
    queued: [],
    returned: null,
    draftStats: { started: 0, discarded: 0 },
  };
  let turn: Turn | null = null;
  let voice: DraftState = IDLE;
  let hovered: string | null = null;
  let lastEdited: string | null = null;
  /** Set when the user takes over mid-utterance; the rest of that speech is ignored. */
  let muted = false;
  let line: Waiting[] = [];
  const listeners = new Set<() => void>();

  const update = (changes: Partial<SessionState>) => {
    state = { ...state, ...changes };
    listeners.forEach((listener) => listener());
  };

  const picked = (keys: readonly string[]) => ({ selected: keys[0] ?? null, also: keys.slice(1) });
  const keepSelection = (spec: Spec) => picked(pinsOf(state).filter((key) => spec.elements[key]));

  /** A stopped stream can end mid-screen, so tidy before recording. */
  function complete(spec: Spec | null): Spec | null {
    if (!spec || spec === currentSpec(state.history)) return null;
    const tidy = finalizeSpec(spec);
    return isEmptySpec(tidy) || !specSchema.safeParse(tidy).success ? null : tidy;
  }

  function record(finished: Turn) {
    const spec = complete(finished.spec);
    turn = null;
    if (!spec) {
      update({ preview: null, working: false, drafting: false });
      return;
    }
    lastEdited = finished.target ?? changedElement(currentSpec(state.history), spec);
    update({
      history: commit(state.history, spec, finished.label),
      preview: null,
      working: false,
      drafting: false,
      ...keepSelection(spec),
    });
  }

  const setLine = (next: Waiting[], changes: Partial<SessionState> = {}) => {
    line = next;
    update({ ...changes, queued: next.map((w) => w.text) });
  };

  /** Runs the next queued request once nothing else is going on. */
  function drain() {
    const [next, ...rest] = line;
    if (turn || !next) return;
    setLine(rest);
    void start(next.text, false, next.images, next.picked);
  }

  function handBack() {
    if (!line.length) return;
    const text = line.map((w) => w.text).join(". ");
    setLine([], { returned: { id: (state.returned?.id ?? 0) + 1, text } });
  }

  /** Ends the running turn. A real turn keeps what is visible; a draft is thrown away. */
  function interrupt() {
    if (!turn) return;
    const running = turn;
    running.controller.abort();
    if (running.draft) {
      turn = null;
      const { started, discarded } = state.draftStats;
      update({ preview: null, working: false, drafting: false, draftStats: { started, discarded: discarded + 1 } });
    } else record(running);
  }

  function finish(running: Turn, result: TurnResult) {
    if (turn !== running) return;
    running.done = true;
    running.spec = result.applied ? result.spec : null;
    const blocked = result.problems.length;
    const problem = result.error ?? (!result.applied && !result.aborted ? "Nothing changed." : null);
    update({
      working: false,
      preview: running.spec,
      retry: problem ? { text: running.label, images: running.images } : null,
      notice: problem
        ? { kind: "error", text: problem }
        : blocked
          ? { kind: "info", text: blockedText(result.problems) }
          : null,
      lastTurn: {
        firstPatchMs: result.firstPatchMs,
        totalMs: result.totalMs,
        applied: result.applied,
        blocked,
        retried: result.retried,
        model: result.model,
      },
    });
    if (running.draft) return;
    record(running);
    if (result.error) handBack();
    else drain();
  }

  async function runModel(running: Turn, aim: Aim) {
    try {
      await streamInto(running, aim);
    } catch (cause) {
      // Whatever happens, never leave the session stuck as working.
      if (turn !== running) return;
      turn = null;
      const text = cause instanceof Error ? cause.message : "Something went wrong";
      const retry = { text: running.label, images: running.images };
      update({ preview: null, working: false, drafting: false, retry, notice: { kind: "error", text } });
      handBack();
    }
  }

  async function streamInto(running: Turn, aim: Aim) {
    const result = await runTurn({
      ...aim,
      utterance: running.label,
      images: running.images,
      spec: currentSpec(state.history),
      fetcher,
      signal: running.controller.signal,
      onSpec: (spec) => {
        if (turn !== running) return;
        running.spec = spec;
        update({ preview: spec });
      },
    });
    finish(running, result);
  }

  function start(utterance: string, draft: boolean, images?: ReferenceImage[], picked?: Picked): Promise<void> {
    // A guess from unfinished speech must not cut off something the user asked for.
    if (draft && turn && !turn.draft) return Promise.resolve();
    const command = commandOf(utterance);
    if (command) {
      if (!draft && command !== "stop") step(command === "undo" ? undo : redo);
      return Promise.resolve();
    }
    if (!draft) interrupt();
    const spec = currentSpec(state.history);
    const at = picked ?? { selected: state.selected, also: state.also, hovered };
    const pins = pinsOf(at).filter((key) => spec.elements[key]);
    // A guess at half a sentence about several places is rarely right.
    if (draft && pins.length > 1) return Promise.resolve();
    const [first] = pins;
    const aim: Aim = {
      // Scoping to the root would only forbid moving the root, so treat it as page-wide.
      scope: pins.length === 1 && first !== spec.root ? first : null,
      pins: pins.length > 1 ? pins : undefined,
      pointer: pins.length ? null : at.hovered,
      recent: pins.length ? null : lastEdited,
    };
    // A new screen is the expensive work, so it waits until the sentence is finished.
    if (draft && tierFor({ ...aim, utterance, spec, images }) === "design") return Promise.resolve();

    const target = first && first !== spec.root ? first : null;
    const running: Turn = { controller: new AbortController(), label: utterance, images, target, draft, done: false, spec: null };
    turn = running;
    const { started, discarded } = state.draftStats;
    update({
      notice: null,
      retry: null,
      drafting: draft,
      working: true,
      draftStats: { started: started + (draft ? 1 : 0), discarded },
    });
    return runModel(running, aim);
  }

  function promote() {
    if (!turn?.draft) return;
    turn.draft = false;
    if (!turn.done) return update({ drafting: false });
    record(turn);
    drain();
  }

  function takeOver() {
    if (voice.status === "idle") return;
    voice = IDLE;
    muted = true;
  }

  function stop() {
    takeOver();
    interrupt();
    drain();
  }

  function step(move: (history: History) => History) {
    takeOver();
    interrupt();
    handBack();
    const history = move(state.history);
    update({ history, notice: null, ...keepSelection(currentSpec(history)) });
  }

  /** `add` pins the element alongside what is already picked, or unpins it. */
  const select = (key: string | null, add = false) => {
    // Pinning into empty space is a miss, not a wish to start over.
    if (add && !key) return;
    // Clicking into a draft means the user wants it: keep it.
    if (key && turn?.draft) {
      takeOver();
      promote();
    }
    const pins = !key ? [] : add ? togglePin(pinsOf(state), key) : [key];
    update({ ...picked(pins), notice: null });
  };

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    submit(utterance: string, images?: ReferenceImage[]): Promise<void> {
      const text = utterance.trim();
      if (!text) return Promise.resolve();
      takeOver();
      const command = commandOf(text);
      const busy = turn && !turn.draft;
      if (!busy || command === "undo" || command === "redo") return start(text, false, images);
      if (command === "stop") stop();
      else setLine([...line, { text, images, picked: { selected: state.selected, also: state.also, hovered } }]);
      return Promise.resolve();
    },
    /**
     * Records a screen made without a model: a theme change or an import. A change
     * given as a function is applied to what a running turn had drawn so far.
     */
    apply(change: Spec | ((current: Spec) => Spec), label: string) {
      takeOver();
      interrupt();
      const current = currentSpec(state.history);
      const next = typeof change === "function" ? change(current) : change;
      if (next !== current) {
        const tidy = finalizeSpec(next);
        lastEdited = changedElement(current, tidy);
        update({ history: commit(state.history, tidy, label), ...keepSelection(tidy), notice: null, lastTurn: null });
      }
      drain();
    },
    unqueue(index: number) {
      setLine(line.filter((_, i) => i !== index));
    },
    speech(event: DraftEvent) {
      if (muted) {
        if (event.type === "final" || event.type === "cancel") muted = false;
        return;
      }
      const next = reduceDraft(voice, event);
      voice = next.state;
      for (const command of next.commands) {
        if (command.type === "start-draft") void start(command.text, true);
        else if (command.type === "abort-draft") {
          if (turn?.draft) interrupt();
        } else if (command.type === "promote-draft") {
          if (turn?.draft) promote();
          // Commands and new screens are never drafted, so run them now.
          else if (event.type === "final") void this.submit(event.text);
        }
        else void this.submit(command.text);
      }
    },
    stop,
    select,
    hover(key: string | null) {
      hovered = key;
    },
    navigate(direction: Direction) {
      const spec = currentSpec(state.history);
      const key = state.selected;
      if (!key) return;
      const parent = parentOf(spec, key);
      if (direction === "parent") return parent && parent !== spec.root ? select(parent) : undefined;
      // Only elements can be selected, never loose text or the page root.
      const elements = (keys: string[]) => keys.filter((k) => spec.elements[k]?.type !== TEXT);
      if (direction === "child") {
        const [child] = elements(spec.elements[key]?.children ?? []);
        return child ? select(child) : undefined;
      }
      const siblings = parent ? elements(spec.elements[parent].children) : [];
      const sibling = siblings[siblings.indexOf(key) + (direction === "next" ? 1 : -1)];
      return sibling ? select(sibling) : undefined;
    },
    undo: () => canUndo(state.history) && step(undo),
    redo: () => canRedo(state.history) && step(redo),
    goto(id: number) {
      const wanted = state.history.nodes[id];
      if (!wanted) return;
      step((history) => {
        // Ending a running turn records a step, which can push the oldest ones out.
        const at = history.nodes.findIndex((n) => n.spec === wanted.spec && n.label === wanted.label);
        return at < 0 ? history : goto(history, at);
      });
    },
  };
}

export type Session = ReturnType<typeof createSession>;
