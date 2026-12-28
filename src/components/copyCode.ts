import { componentSource } from "@/lib/export/components";
import type { Spec } from "@/lib/spec/types";

/** The React code of the selected element, or of the whole screen. */
export const codeFor = (spec: Spec, part: string | null): string =>
  componentSource(spec, part ?? spec.root, part ? "Component" : "Screen");

/** Puts that code on the clipboard and resolves with what to tell the person. */
export async function copyCode(spec: Spec, part: string | null): Promise<string> {
  await navigator.clipboard.writeText(codeFor(spec, part)).catch((cause: Error) => {
    throw new Error(`Could not copy: ${cause.message}`);
  });
  return part ? "Copied the selected element as a React component." : "Copied the screen as a React component.";
}
