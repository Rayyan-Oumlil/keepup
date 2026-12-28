"use client";

import { useState, useSyncExternalStore } from "react";
import { supabase } from "@/lib/cloud/client";
import type { History } from "@/lib/history/tree";
import { createSession } from "@/lib/session/controller";
import type { Fetcher } from "@/lib/session/runTurn";
import { isPublicSite } from "@/lib/publicSite";

/** The hosted site generates for signed-in users only. */
async function accountHeader(): Promise<Record<string, string>> {
  if (!isPublicSite()) return {};
  const { data } = await supabase().auth.getSession();
  return data.session ? { authorization: `Bearer ${data.session.access_token}` } : {};
}

const fetcher: Fetcher = async (body, signal) =>
  fetch("/api/generate", {
    method: "POST",
    headers: { "content-type": "application/json", ...(await accountHeader()) },
    body: JSON.stringify(body),
    signal,
  });

export function useSession(history?: History) {
  const [session] = useState(() => createSession({ fetcher, history }));
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  return { session, state };
}
