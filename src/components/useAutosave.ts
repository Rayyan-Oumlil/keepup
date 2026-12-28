"use client";

import { useLayoutEffect, useState } from "react";
import { createAutosaver, persistSession, type Autosaver, type SaveState } from "@/lib/session/autosave";
import type { Session } from "@/lib/session/controller";
import type { Project } from "@/lib/server/projects";
import { putJson } from "./api";

/** Savers of projects that are closed but not yet written stay here, so closing the tab still warns. */
const savers = new Map<string, Autosaver>();

// Registered once, so it still asks after the screen with the unwritten change is closed.
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (event) => {
    if ([...savers.values()].some((saver) => saver.dirty())) event.preventDefault();
  });
}

/** Waits for every write under way, so that a list read next includes it. */
export async function settleSaves(): Promise<void> {
  await Promise.all([...savers.values()].map((saver) => saver.settled()));
}

/** Finishes writes under way, then says whether this project can be read back without losing a change. */
export async function flushSaves(projectId: string): Promise<boolean> {
  await settleSaves();
  return !savers.get(projectId)?.waiting();
}

function createFor(project: Project, onState: (state: SaveState) => void): Autosaver {
  const writer = crypto.randomUUID();
  return createAutosaver({
    revision: project.revision,
    onState,
    save: (history, baseRevision) =>
      putJson<{ revision: number }>(`/api/projects/${project.id}`, { history, baseRevision, writer }),
  });
}

export function useAutosave(project: Project, session: Session): SaveState {
  const [status, setStatus] = useState<SaveState>("saved");
  const [saver] = useState(() => createFor(project, setStatus));
  const projectId = project.id;

  // A layout effect: the write of a project being left must start before anything can ask to read it back.
  useLayoutEffect(() => {
    savers.set(projectId, saver);
    const detach = persistSession(session, saver);
    const warn = (event: BeforeUnloadEvent) => {
      if (session.getState().working) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      detach();
      if (!saver.dirty()) savers.delete(projectId);
    };
  }, [session, saver, projectId]);

  return status;
}
