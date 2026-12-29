"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/cloud/client";
import { isPublicSite } from "@/lib/publicSite";

export type Account = { id: string; email: string };

/** The signed-in user of the hosted site, and whether they came to choose a new password. Always null on a local install. */
export function useAccount() {
  const [account, setAccount] = useState<Account | null>(null);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!isPublicSite()) return;
    const { data } = supabase().auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      const user = session?.user;
      setAccount((now) => (now?.id === user?.id ? now : user ? { id: user.id, email: user.email ?? "" } : null));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase().auth.signOut();
    if (error) throw new Error(`Signing out failed: ${error.message}`);
  }, []);

  return { account, signOut, recovering, recovered: () => setRecovering(false) };
}
