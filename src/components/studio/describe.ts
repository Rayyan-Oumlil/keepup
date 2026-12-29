import { textContent } from "@/lib/spec/graph";
import { translator, type Translate } from "@/lib/i18n/translate";
import type { Spec } from "@/lib/spec/types";

const MAX = 32;

const NAMES: Record<string, string> = {
  p: "Text", span: "Text", strong: "Text", em: "Text", small: "Text", label: "Label", blockquote: "Quote",
  a: "Link", button: "Button", img: "Picture", svg: "Drawing", i: "Icon",
  input: "Field", textarea: "Field", select: "List", form: "Form",
  ul: "List", ol: "List", li: "Item", table: "Table", tr: "Row", td: "Cell", th: "Cell",
  header: "Header", footer: "Footer", nav: "Menu", main: "Page", section: "Section",
};

/** What a selection chip says: the kind of part, and the words the user can see in it. */
export function describeElement(spec: Spec, key: string, t: Translate = translator("en")): string | null {
  const element = spec.elements[key];
  if (!element) return null;
  const heading = element.children.find((c) => /^h[1-6]$/.test(spec.elements[c]?.type ?? ""));
  const title = (textContent(spec, heading ?? key) || (element.props.alt ?? element.props.placeholder ?? "")).trim();
  const short = title.length > MAX ? `${title.slice(0, MAX)}…` : title;
  const name = /^h[1-6]$/.test(element.type) ? "Heading" : (NAMES[element.type] ?? "Block");
  return short ? t("{kind} “{text}”", { kind: t(name), text: short }) : t(name);
}
