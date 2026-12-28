"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/cloud/client";
import { Dialog } from "../ui/Dialog";

type Props = { onClose: () => void; onSignedIn: () => void };
type Mode = "in" | "up";

const MIN_PASSWORD = 8;

export function AuthDialog({ onClose, onSignedIn }: Props) {
  const [mode, setMode] = useState<Mode>("up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mailed, setMailed] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const auth = supabase().auth;
    const result =
      mode === "in"
        ? await auth.signInWithPassword({ email, password })
        : await auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (result.error) return setError(result.error.message);
    // No session after signing up means the address has to be confirmed first.
    if (!result.data.session) return setMailed(true);
    onSignedIn();
  };

  if (mailed) {
    return (
      <Dialog title="Check your email" onClose={onClose}>
        <p className="hint">Open the link sent to {email} to confirm your account, then sign in.</p>
      </Dialog>
    );
  }

  return (
    <Dialog title={mode === "up" ? "Create your account" : "Sign in"} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <label>
          Email
          <input className="field" type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input className="field" type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} required minLength={mode === "up" ? MIN_PASSWORD : undefined} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p role="alert" className="hint">{error}</p>}
        <p className="hint">
          {mode === "up" ? "Already have an account? " : "New here? "}
          <button type="button" className="link" onClick={() => (setMode(mode === "up" ? "in" : "up"), setError(null))}>
            {mode === "up" ? "Sign in" : "Create one"}
          </button>
        </p>
        <div className="form-actions">
          <button type="submit" className="btn btn-solid" disabled={busy}>
            {mode === "up" ? "Create account" : "Sign in"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
