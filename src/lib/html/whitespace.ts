import { TEXT } from "@/lib/spec/types";
import { INLINE } from "./allow";
import type { TurnDocument } from "./document";

/** Once an element is complete, drops the indentation around its children. */
export function tidyWhitespace(document: TurnDocument, key: string) {
  const element = document.get(key);
  if (!element || element.type === "pre" || element.type === "textarea") return;
  const isInline = (child?: string) => {
    const type = child ? document.get(child)?.type : undefined;
    return type !== undefined && INLINE.has(type);
  };

  const { children } = element;
  const kept = children.filter((child, i) => {
    const node = document.get(child);
    if (node?.type !== TEXT || node.props.text.trim()) return true;
    return isInline(children[i - 1]) && isInline(children[i + 1]);
  });
  if (!INLINE.has(element.type)) {
    kept.forEach((child, i) => {
      const node = document.get(child);
      if (node?.type !== TEXT) return;
      let { text } = node.props;
      if (i === 0) text = text.trimStart();
      if (i === kept.length - 1) text = text.trimEnd();
      if (text !== node.props.text) document.write(child, { ...node, props: { text } });
    });
  }
  children.filter((c) => !kept.includes(c)).forEach((c) => document.discard(c));
  document.setChildren(key, kept);
}
