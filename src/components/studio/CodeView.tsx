"use client";

import { useMemo } from "react";
import { isEmptySpec, type Spec } from "@/lib/spec/types";
import { codeFor, copyCode } from "../copyCode";

type Props = {
  spec: Spec;
  selected: string | null;
  onDone: (message: string) => void;
  onError: (message: string) => void;
};

/** The React code of the screen, or of the selected element alone. */
export function CodeView({ spec, selected, onDone, onError }: Props) {
  const part = selected && spec.elements[selected] ? selected : null;
  const code = useMemo(() => (isEmptySpec(spec) ? "" : codeFor(spec, part)), [spec, part]);
  const copy = () => void copyCode(spec, part).then(onDone, (error: Error) => onError(error.message));

  return (
    <div className="code">
      <div className="code-head">
        <span>{part ? "Component.tsx · selected element" : "Screen.tsx"}</span>
        <button type="button" className="btn" disabled={!code} onClick={copy}>Copy</button>
      </div>
      <pre tabIndex={0} aria-label="React code" data-testid="code">{code || "// Nothing to show yet."}</pre>
    </div>
  );
}
