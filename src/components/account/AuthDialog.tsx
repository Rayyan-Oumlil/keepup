"use client";

import { useT } from "../i18n/Language";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/cloud/client";
import type { AccountPrompt } from "@/lib/signUpPrompt";
import { Dialog } from "../ui/Dialog";
import { MIN_PASSWORD } from "./password";

type Props = { prompt: AccountPrompt; onClose: () => void; onSignedIn: () => void };
type Mode = "in" | "up" | "forgot";

const WORDS: Record<Mode, { title: string; action: string }> = {
  up: { title: "Create your account", action: "Create account" },
  in: { title: "Sign in", action: "Sign in" },
  forgot: { title: "Reset your password", action: "Send the link" },
};

export function AuthDialog({ prompt, onClose, onSignedIn }: Props) {
  const t = useT();
  const [mode, setMode] = useState<Mode>(prompt.mode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mailed, setMailed] = useState(false);

  const go = (next: Mode) => {
    setMode(next);
    setMailed(false);
    setError(null);
  };

  const ask = async (): Promise<{ error: Error | null; signedIn: boolean }> => {
    const auth = supabase().auth;
    const back = window.location.origin;
    if (mode === "forgot") return { ...(await auth.resetPasswordForEmail(email, { redirectTo: back })), signedIn: false };
    const { data, error } =
      mode === "in"
        ? await auth.signInWithPassword({ email, password })
        : await auth.signUp({ email, password, options: { emailRedirectTo: back } });
    // No session after signing up means the address has to be confirmed first.
    return { error, signedIn: Boolean(data.session) };
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await ask();
    setBusy(false);
    if (result.error) setError(result.error.message);
    else if (result.signedIn) onSignedIn();
    else setMailed(true);
  };

  const link = (to: Mode, text: string) => <button type="button" className="link" onClick={() => go(to)}>{text}</button>;

  if (mailed) {
    return (
      <Dialog title={t("Check your email")} onClose={onClose}>
        <p className="hint">
          {mode === "forgot"
            ? t("If {email} has an account, a link to choose a new password is on its way.", { email })
            : t("Open the link sent to {email} to confirm your account.", { email })}{" "}
          {t("It can take a minute; look in the spam folder too.")}
        </p>
        <p className="hint">{t("Nothing arrived? You may already have an account:")} {link("in", t("sign in"))}{mode === "up" && <> {t("or")} {link("forgot", t("reset your password"))}</>}.</p>
      </Dialog>
    );
  }

  return (
    <Dialog title={t(WORDS[mode].title)} onClose={onClose}>
      <form onSubmit={submit} className="form">
        {prompt.reason && <p>{t(prompt.reason)}</p>}
        {mode === "up" && !prompt.reason && <p className="hint">{t("Your screens are saved and open on any device. Free.")}</p>}
        <label>
          {t("Email")}
          <input className="field" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {mode !== "forgot" && (
          <label>
            {t("Password")}
            <input className="field" type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} required minLength={mode === "up" ? MIN_PASSWORD : undefined} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        {mode === "up" && <p className="hint">{t("At least {count} characters.", { count: MIN_PASSWORD })}</p>}
        {error && <p role="alert" className="hint">{t(error)}</p>}
        <p className="hint">
          {mode === "up" ? <>{t("Already have an account?")} {link("in", t("Sign in"))}</> : <>{t("New here?")} {link("up", t("Create an account"))}</>}
          {mode === "in" && <> · {link("forgot", t("Forgot your password?"))}</>}
        </p>
        <div className="form-actions">
          <button type="submit" className="btn btn-solid" disabled={busy}>{t(WORDS[mode].action)}</button>
        </div>
      </form>
    </Dialog>
  );
}
