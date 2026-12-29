"use client";

import { useT } from "../i18n/Language";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/cloud/client";
import { Dialog } from "../ui/Dialog";
import { MIN_PASSWORD } from "./password";

type Props = { onClose: () => void; onSaved: () => void };

/** Shown to someone who came back through the link in a password email. */
export function PasswordDialog({ onClose, onSaved }: Props) {
  const t = useT();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await supabase().auth.updateUser({ password });
    setBusy(false);
    if (result.error) return setError(result.error.message);
    onSaved();
  };

  return (
    <Dialog title={t("Choose a new password")} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <label>
          {t("New password")}
          <input className="field" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <p className="hint">{t("At least {count} characters.", { count: MIN_PASSWORD })}</p>
        {error && <p role="alert" className="hint">{t(error)}</p>}
        <div className="form-actions">
          <button type="submit" className="btn btn-solid" disabled={busy}>{t("Save password")}</button>
        </div>
      </form>
    </Dialog>
  );
}
