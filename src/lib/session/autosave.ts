/** Keeps the stored project in step with the history, without losing or overwriting work. */
import type { History } from "@/lib/history/tree";
import type { Session } from "./controller";

export type SaveState = "saved" | "saving" | "failed" | "conflict";

/** Writes the history on top of the revision it was made from. */
export type Save = (history: History, baseRevision: number) => Promise<{ revision: number }>;

type Options = {
  save: Save;
  revision: number;
  onState: (state: SaveState) => void;
  delayMs?: number;
  retryMs?: number;
};

const MAX_RETRY_MS = 30_000;

export function createAutosaver({ save, revision, onState, delayMs = 500, retryMs = 2000 }: Options) {
  let base = revision;
  let unsaved: History | null = null;
  let writing = false;
  let conflict = false;
  let failures = 0;
  let attempt: Promise<void> = Promise.resolve();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const schedule = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(flush, ms);
  };

  function failed(history: History, status: number | undefined) {
    const changedMeanwhile = unsaved !== null;
    unsaved ??= history;
    if (status === 409) {
      conflict = true;
      onState("conflict");
      return;
    }
    onState("failed");
    // The project no longer exists, so there is nowhere left to write to.
    if (status === 404) unsaved = null;
    else if (status === undefined || status >= 500) schedule(Math.min(retryMs * 2 ** failures++, MAX_RETRY_MS));
    else if (changedMeanwhile) schedule(delayMs);
  }

  function flush() {
    clearTimeout(timer);
    const history = unsaved;
    if (!history || writing || conflict) return;
    unsaved = null;
    writing = true;
    attempt = save(history, base).then(
      (result) => {
        writing = false;
        base = result.revision;
        failures = 0;
        if (unsaved) flush();
        else onState("saved");
      },
      (error: { status?: number }) => {
        writing = false;
        console.error("Saving the project failed", error);
        failed(history, error.status);
      },
    );
  }

  return {
    push(history: History) {
      unsaved = history;
      if (conflict) return;
      onState("saving");
      schedule(delayMs);
    },
    flush,
    dirty: () => writing || unsaved !== null,
    /** True while a change is still expected to reach the server. */
    waiting: () => writing || (unsaved !== null && !conflict),
    /** Writes now, and resolves once no write is under way, whether or not it succeeded. */
    async settled() {
      flush();
      while (writing) await attempt;
    },
  };
}

export type Autosaver = ReturnType<typeof createAutosaver>;

/** Saves what a session records. The returned function ends the session's work and writes it out. */
export function persistSession(session: Session, saver: Autosaver): () => void {
  let last = session.getState().history;
  const unsubscribe = session.subscribe(() => {
    const { history } = session.getState();
    if (history === last) return;
    last = history;
    saver.push(history);
  });
  return () => {
    // Records whatever a running turn had put on screen.
    session.stop();
    unsubscribe();
    saver.flush();
  };
}
