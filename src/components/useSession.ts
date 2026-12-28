"use client";

import { useState, useSyncExternalStore } from "react";
import type { History } from "@/lib/history/tree";
import { createSession } from "@/lib/session/controller";
import type { Fetcher } from "@/lib/session/runTurn";

const fetcher: Fetcher = (body, signal) =>
  fetch("/api/generate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

export function useSession(history?: History) {
  const [session] = useState(() => createSession({ fetcher, history }));
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  return { session, state };
}
