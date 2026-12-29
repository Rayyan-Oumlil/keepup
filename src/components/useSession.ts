"use client";

import { useState, useSyncExternalStore } from "react";
import { supabase } from "@/lib/cloud/client";
import type { History } from "@/lib/history/tree";
import { createSession } from "@/lib/session/controller";
import { accountPrompt, SIGN_UP_EVENT } from "@/lib/signUpPrompt";
import type { Fetcher } from "@/lib/session/runTurn";
import { isPublicSite } from "@/lib/publicSite";

/** Says who is asking. Without an account the hosted site allows a few generations. */
async function accountHeader(): Promise<Record<string, string>> {
  if (!isPublicSite()) return {};
  const { data } = await supabase().auth.getSession();
  return data.session ? { authorization: `Bearer ${data.session.access_token}` } : {};
}

export const fetcher: Fetcher = async (body, signal) => {
  const account = await accountHeader();
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "content-type": "application/json", ...account },
    body: JSON.stringify(body),
    signal,
  });
  const prompt = isPublicSite() ? await accountPrompt(response, "authorization" in account) : null;
  if (prompt) window.dispatchEvent(new CustomEvent(SIGN_UP_EVENT, { detail: prompt }));
  return response;
};

export function useSession(history?: History) {
  const [session] = useState(() => createSession({ fetcher, history }));
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  return { session, state };
}
