"use client";

import { useMemo } from "react";
import { componentSource } from "@/lib/export/components";
import { isEmptySpec, type Spec } from "@/lib/spec/types";

type Props = {
  spec: Spec;
  selected: string | null;
  onDone: (message: string) => void;
  onError: (message: string) => void;
};

/** The React code of the screen, or of the selected element alone. */
export function CodeView({ spec, selected, onDone, onError }: Props) {
  const part = selected && spec.elements[selected] ? selected : null;
  const code = useMemo(
    () => (isEmptySpec(spec) ? "" : componentSource(spec, part ?? spec.root, part ? "Component" : "Screen")),
    [spec, part],
  );
  const copy = () =>
    void navigator.clipboard.writeText(code).then(
      () => onDone(part ? "Copied the selected element as a React component." : "Copied the screen as a React component."),
      (error: Error) => onError(`Could not copy: ${error.message}`),
    );

  return (
    <div className="code">
      <div className="code-head">
        <span>{part ? "Component.tsx · selected element" : "Screen.tsx"}</span>
        <button type="button" className="btn btn-soft" disabled={!code} onClick={copy}>Copy</button>
      </div>
      <pre tabIndex={0} aria-label="React code" data-testid="code">{code || "// Nothing to show yet."}</pre>
    </div>
  );
}
