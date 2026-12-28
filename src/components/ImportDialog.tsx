"use client";

import { useState, type FormEvent } from "react";
import { createDocumentStream } from "@/lib/html/stream";
import { finalizeSpec } from "@/lib/spec/graph";
import { isEmptySpec, type Spec } from "@/lib/spec/types";
import { Dialog } from "./ui/Dialog";

type Props = { base: Spec; onImport: (spec: Spec) => void; onClose: () => void };

/** Markup goes through the same allowlist as model replies. */
export function importHtml(base: Spec, html: string): Spec | null {
  const stream = createDocumentStream(base, null);
  // Also accept markup copied from a React component.
  stream.push(`<kp-page>${html.replace(/\bclassName=/g, "class=")}</kp-page>`);
  stream.end();
  const spec = finalizeSpec(stream.spec());
  return stream.applied() && !isEmptySpec(spec) ? spec : null;
}

export function ImportDialog({ base, onImport, onClose }: Props) {
  const [html, setHtml] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const spec = importHtml(base, html);
    if (spec) onImport(spec);
    else setProblem("No usable markup found.");
  };

  return (
    <Dialog title="Import HTML" onClose={onClose}>
      <form onSubmit={submit} className="form">
        <p className="hint">Paste HTML with Tailwind classes. {isEmptySpec(base) ? "It becomes a new screen." : "It replaces this screen; undo brings it back."} Scripts and styles are removed.</p>
        <textarea className="field" aria-label="HTML" rows={12} required value={html} onChange={(e) => setHtml(e.target.value)} />
        {problem && <p role="status" className="hint" style={{ color: "var(--bad)" }}>{problem}</p>}
        <div className="form-actions">
          <button type="submit" className="btn btn-solid">Import</button>
        </div>
      </form>
    </Dialog>
  );
}
