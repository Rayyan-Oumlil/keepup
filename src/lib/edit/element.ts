/** The one-press changes to a picked element. They need no model. */
import { subtreeKeys, parentOf } from "@/lib/spec/graph";
import type { Spec, UIElement } from "@/lib/spec/types";
import { addClasses, hasTextSize, resizePadding, resizeText } from "./classes";

const classOf = (element: UIElement) => element.props.class ?? "";

/** One size step for the element and everything written inside it. Returns the same screen at the end of the scale. */
export function resize(spec: Spec, key: string, by: 1 | -1): Spec {
  if (!spec.elements[key]) return spec;
  const changes: Record<string, UIElement> = {};
  const set = (k: string, value: string) => {
    const element = spec.elements[k];
    if (value !== classOf(element)) changes[k] = { ...element, props: { ...element.props, class: value } };
  };
  const sized = [...subtreeKeys(spec, key)].filter((k) => spec.elements[k] && hasTextSize(classOf(spec.elements[k])));
  sized.filter((k) => k !== key).forEach((k) => set(k, resizeText(classOf(spec.elements[k]), by)));

  const own = classOf(spec.elements[key]);
  const padded = resizePadding(own, by);
  if (hasTextSize(own)) set(key, resizeText(padded, by));
  else set(key, sized.length ? padded : addClasses(padded, by > 0 ? "text-lg" : "text-sm"));

  return Object.keys(changes).length ? { ...spec, elements: { ...spec.elements, ...changes } } : spec;
}

export function remove(spec: Spec, key: string): Spec {
  const parent = parentOf(spec, key);
  if (!parent) return spec;
  const gone = subtreeKeys(spec, key);
  const elements = Object.fromEntries(Object.entries(spec.elements).filter(([k]) => !gone.has(k)));
  elements[parent] = { ...spec.elements[parent], children: spec.elements[parent].children.filter((c) => c !== key) };
  return { ...spec, elements };
}
