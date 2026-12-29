"use client";

import { useT } from "./i18n/Language";
import { useState, type FormEvent } from "react";
import { createDocumentStream } from "@/lib/html/stream";
import { finalizeSpec } from "@/lib/spec/graph";
import { isEmptySpec, type Spec } from "@/lib/spec/types";
import { Dialog } from "./ui/Dialog";

type Props = { base: Spec; onImport: (spec: Spec) => void; onClose: () => void };

/** Markup goes through the same allowlist as model replies. */
function importHtml(base: Spec, html: string): Spec | null {
  const stream = createDocumentStream(base, null);
  // Also accept markup copied from a React component.
  stream.push(`<kp-page>${html.replace(/\bclassName=/g, "class=")}</kp-page>`);
  stream.end();
  const spec = finalizeSpec(stream.spec());
  return stream.applied() && !isEmptySpec(spec) ? spec : null;
}

export function ImportDialog({ base, onImport, onClose }: Props) {
  const t = useT();
  const [html, setHtml] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const spec = importHtml(base, html);
    if (spec) onImport(spec);
    else setProblem("No usable markup found.");
  };

  return (
    <Dialog title={t("Import HTML")} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <p className="hint">{t("Paste HTML with Tailwind classes.")} {isEmptySpec(base) ? t("It becomes a new screen.") : t("It replaces this screen; undo brings it back.")} {t("Scripts and styles are removed.")}</p>
        <textarea className="field" aria-label="HTML" rows={12} required value={html} onChange={(e) => setHtml(e.target.value)} />
        {problem && <p role="status" className="hint" style={{ color: "var(--bad)" }}>{t(problem)}</p>}
        <div className="form-actions">
          <button type="submit" className="btn btn-solid">{t("Import")}</button>
        </div>
      </form>
    </Dialog>
  );
}
