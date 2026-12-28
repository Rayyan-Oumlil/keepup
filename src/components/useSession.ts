"use client";

import { useState, useSyncExternalStore } from "react";
import { supabase } from "@/lib/cloud/client";
import type { History } from "@/lib/history/tree";
import { createSession } from "@/lib/session/controller";
import { SIGN_UP_EVENT } from "@/lib/signUpPrompt";
import type { Fetcher } from "@/lib/session/runTurn";
import { isPublicSite } from "@/lib/publicSite";

/** Says who is asking. Without an account the hosted site allows a few generations. */
async function accountHeader(): Promise<Record<string, string>> {
  if (!isPublicSite()) return {};
  const { data } = await supabase().auth.getSession();
  return data.session ? { authorization: `Bearer ${data.session.access_token}` } : {};
}

const fetcher: Fetcher = async (body, signal) => {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "content-type": "application/json", ...(await accountHeader()) },
    body: JSON.stringify(body),
    signal,
  });
  if (isPublicSite() && response.status === 401) window.dispatchEvent(new Event(SIGN_UP_EVENT));
  return response;
};

export function useSession(history?: History) {
  const [session] = useState(() => createSession({ fetcher, history }));
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  return { session, state };
}
