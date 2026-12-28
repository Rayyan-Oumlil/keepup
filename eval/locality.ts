import { parentOf, subtreeKeys } from "../src/lib/spec/graph";
import type { Spec } from "../src/lib/spec/types";

/**
 * Elements outside the selection that differ. The selection's parent may only move
 * or drop it, or take in new elements that replace it.
 */
export function changedOutside(before: Spec, after: Spec, scope: string): string[] {
  const inside = subtreeKeys(before, scope);
  const parent = parentOf(before, scope);
  const strip = (key: string, spec: Spec) => {
    const element = spec.elements[key];
    if (!element || key !== parent) return JSON.stringify(element);
    const children = element.children.filter((c) => c !== scope && c in before.elements);
    return JSON.stringify({ ...element, children });
  };
  return Object.keys(before.elements).filter((k) => !inside.has(k) && strip(k, before) !== strip(k, after));
}
