import { TEXT, type Spec } from "@/lib/spec/types";
import { VOID } from "./allow";

export const escapeText = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const escapeAttribute = (value: string) => escapeText(value).replace(/"/g, "&quot;");

/** The tree as HTML. With `keys`, each element is labelled so a model can point at it. */
export function serialize(spec: Spec, { keys = false }: { keys?: boolean } = {}): string {
  const visit = (key: string): string => {
    const element = spec.elements[key];
    if (!element) return "";
    if (element.type === TEXT) return escapeText(element.props.text);
    const inner = () => element.children.map(visit).join("");
    if (element.type === "#root") return inner();
    const attributes = Object.entries(element.props)
      .map(([name, value]) => ` ${name}="${escapeAttribute(value)}"`)
      .join("");
    const open = `<${element.type}${keys ? ` data-k="${key}"` : ""}${attributes}>`;
    return VOID.has(element.type) ? open : `${open}${inner()}</${element.type}>`;
  };
  return visit(spec.root);
}
