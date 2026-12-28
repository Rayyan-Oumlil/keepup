import { createDocumentStream } from "@/lib/html/stream";
import { finalizeSpec, orderedKeys, textContent } from "@/lib/spec/graph";
import { EMPTY_SPEC, type Spec } from "@/lib/spec/types";

export function build(html: string): Spec {
  const stream = createDocumentStream(EMPTY_SPEC, null);
  stream.push(html);
  stream.end();
  return finalizeSpec(stream.spec());
}

export const textOf = (spec: Spec, key: string): string => textContent(spec, key);

export const typesOf = (spec: Spec, key: string): string[] =>
  orderedKeys({ ...spec, root: key }).map((k) => spec.elements[k].type);

/** The first element with this tag whose whole text is exactly `text`. */
export const findKey = (spec: Spec, type: string, text?: string): string => {
  const found = orderedKeys(spec).find(
    (k) => spec.elements[k].type === type && (text === undefined || textContent(spec, k) === text),
  );
  if (!found) throw new Error(`No <${type}> with text ${text}`);
  return found;
};
