import { textContent } from "@/lib/spec/graph";
import type { Spec } from "@/lib/spec/types";

const MAX = 32;

/** What a selection chip says: the tag and the words the user can see in it. */
export function describeElement(spec: Spec, key: string): string | null {
  if (!spec.elements[key]) return null;
  const heading = spec.elements[key].children.find((c) => /^h[1-6]$/.test(spec.elements[c]?.type ?? ""));
  const title = textContent(spec, heading ?? key).trim();
  const short = title.length > MAX ? `${title.slice(0, MAX)}…` : title;
  return `${spec.elements[key].type}${short ? ` “${short}”` : ""}`;
}
