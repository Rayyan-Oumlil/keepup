import { finalizeSpec } from "@/lib/spec/graph";
import { TEXT, type Spec, type UIElement } from "@/lib/spec/types";
import { cleanAttributes, TAGS, THEME_TOKENS } from "./allow";

function clean(element: UIElement): UIElement | null {
  if (element.type === TEXT) return { ...element, props: { text: String(element.props.text ?? "") }, children: [] };
  if (element.type === "#root") {
    const props = Object.fromEntries(
      Object.entries(element.props).filter(([name, value]) => Object.hasOwn(THEME_TOKENS, name) && THEME_TOKENS[name].test(value)),
    );
    return { ...element, props };
  }
  const tag = TAGS.get(element.type.toLowerCase());
  return tag ? { type: tag, props: cleanAttributes(element.props), children: element.children } : null;
}

/** Applies the parser allowlist to a screen read from disk or sent by the browser. */
export function sanitizeSpec(spec: Spec): Spec {
  const elements = Object.fromEntries(
    Object.entries(spec.elements)
      .map(([key, element]) => [key, clean(element)] as const)
      .filter((entry): entry is [string, UIElement] => entry[1] !== null),
  );
  return finalizeSpec({ root: spec.root, elements });
}
