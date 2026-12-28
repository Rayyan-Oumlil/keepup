import { TEXT, type Spec, type UIElement } from "./types";

export function subtreeKeys(spec: Spec, key: string): Set<string> {
  const seen = new Set<string>();
  const queue = [key];
  while (queue.length) {
    const next = queue.pop() as string;
    if (seen.has(next)) continue;
    seen.add(next);
    queue.push(...(spec.elements[next]?.children ?? []));
  }
  return seen;
}

export function parentOf(spec: Spec, key: string): string | null {
  return Object.keys(spec.elements).find((k) => spec.elements[k].children.includes(key)) ?? null;
}

/** Keys reachable from the root, in reading order. */
export function orderedKeys(spec: Spec): string[] {
  const seen = new Set<string>();
  const visit = (key: string) => {
    if (seen.has(key) || !spec.elements[key]) return;
    seen.add(key);
    spec.elements[key].children.forEach(visit);
  };
  visit(spec.root);
  return [...seen];
}

export function textContent(spec: Spec, key: string): string {
  const element = spec.elements[key];
  if (!element) return "";
  if (element.type === TEXT) return element.props.text;
  return element.children.map((c) => textContent(spec, c)).join("");
}

/** Drops dangling child references, repeated parents and unreachable elements. */
export function finalizeSpec(spec: Spec): Spec {
  const claimed = new Set<string>([spec.root]);
  const elements: Record<string, UIElement> = {};
  const queue = spec.elements[spec.root] ? [spec.root] : [];
  while (queue.length) {
    const key = queue.shift() as string;
    const element = spec.elements[key];
    const children = element.children.filter((c) => spec.elements[c] && !claimed.has(c));
    children.forEach((c) => claimed.add(c));
    elements[key] = children.length === element.children.length ? element : { ...element, children };
    queue.push(...children);
  }
  return { root: elements[spec.root] ? spec.root : "", elements };
}

/** The one element a change was about, or null. It is what "it" means in the next request. */
export function changedElement(before: Spec, after: Spec): string | null {
  const parents = new Map(Object.entries(after.elements).flatMap(([key, e]) => e.children.map((c) => [c, key] as const)));
  const differs = (key: string) => JSON.stringify(before.elements[key]?.props) !== JSON.stringify(after.elements[key].props);
  const touched = new Set(
    Object.keys(after.elements)
      .filter(differs)
      .map((key) => (after.elements[key].type === TEXT ? (parents.get(key) ?? key) : key)),
  );
  const insideAnother = (key: string): boolean => {
    for (let k = parents.get(key); k; k = parents.get(k)) if (touched.has(k)) return true;
    return false;
  };
  const tops = [...touched].filter((key) => !insideAnother(key));
  return tops.length === 1 && tops[0] !== after.root ? tops[0] : null;
}
