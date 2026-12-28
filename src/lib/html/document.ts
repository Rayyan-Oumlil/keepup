import { LIMITS } from "@/lib/spec/limits";
import { parentOf, subtreeKeys } from "@/lib/spec/graph";
import { ROOT_KEY, TEXT, type Spec, type UIElement } from "@/lib/spec/types";

/**
 * The working copy of one turn. Elements are replaced, never changed, so the
 * spec the turn started from and every snapshot stay as they were.
 */
export function createDocument(base: Spec) {
  const elements: Record<string, UIElement> = { ...base.elements };
  elements[ROOT_KEY] ??= { type: "#root", props: {}, children: [] };
  let size = Object.keys(elements).length;
  let counter = Math.max(0, ...Object.keys(elements).map((k) => Number(/^k(\d+)$/.exec(k)?.[1] ?? 0)));
  let snapshot: Spec | null = null;

  const write = (key: string, element: UIElement) => {
    elements[key] = element;
    snapshot = null;
  };

  const get = (key: string): UIElement | undefined => (Object.hasOwn(elements, key) ? elements[key] : undefined);

  const spec = (): Spec => (snapshot ??= { root: ROOT_KEY, elements: { ...elements } });

  function setChildren(key: string, children: string[]) {
    const current = elements[key];
    const same = children.length === current.children.length && children.every((c, i) => c === current.children[i]);
    if (!same) write(key, { ...current, children });
  }

  /** Returns null once the page is as large as it may get. */
  function create(type: string, props: Record<string, string>): string | null {
    if (size > LIMITS.elements) return null;
    const key = `k${++counter}`;
    write(key, { type, props, children: [] });
    size += 1;
    return key;
  }

  /** `at` past the end means append. A full parent takes no more, and the new element is dropped. */
  function insert(parent: string, key: string, at = Number.POSITIVE_INFINITY): boolean {
    const children = elements[parent].children;
    if (children.length >= LIMITS.children) {
      discard(key);
      return false;
    }
    const index = Math.min(at, children.length);
    setChildren(parent, [...children.slice(0, index), key, ...children.slice(index)]);
    return true;
  }

  function discard(key: string) {
    for (const k of subtreeKeys({ root: key, elements }, key)) {
      delete elements[k];
      size -= 1;
    }
    snapshot = null;
  }

  function remove(key: string) {
    const parent = parentOf(spec(), key);
    if (parent) setChildren(parent, elements[parent].children.filter((c) => c !== key));
    discard(key);
  }

  /** Puts the finished `fresh` subtree where `target` was, giving back the keys it asked to keep. */
  function replace(target: string, fresh: string, wanted: ReadonlyMap<string, string>): { parent: string; key: string } | null {
    const parent = parentOf(spec(), target);
    if (!parent) return null;
    const keys = [...subtreeKeys({ root: fresh, elements }, fresh)];
    const moved = keys.map((k) => [wanted.get(k) ?? k, elements[k]] as const);
    const root = wanted.get(fresh) ?? fresh;
    const siblings = elements[parent].children;
    discard(target);
    keys.forEach((k) => delete elements[k]);
    for (const [key, element] of moved) {
      elements[key] = { ...element, children: element.children.map((c) => wanted.get(c) ?? c) };
    }
    setChildren(parent, siblings.map((c) => (c === target ? root : c)));
    snapshot = null;
    return { parent, key: root };
  }

  function appendText(parent: string, raw: string, keepSpacing: boolean): boolean {
    const tidy = (text: string) => (keepSpacing ? text : text.replace(/\s+/g, " "));
    const lastKey = elements[parent].children.at(-1);
    const last = lastKey ? elements[lastKey] : undefined;
    if (lastKey && last?.type === TEXT) {
      write(lastKey, { ...last, props: { text: tidy(last.props.text + raw).slice(0, LIMITS.value) } });
      return true;
    }
    const key = create(TEXT, { text: tidy(raw).slice(0, LIMITS.value) });
    return key !== null && insert(parent, key);
  }

  return { get, spec, setChildren, create, insert, discard, remove, replace, appendText, write };
}

export type TurnDocument = ReturnType<typeof createDocument>;
