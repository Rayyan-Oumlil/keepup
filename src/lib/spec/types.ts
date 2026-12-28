/**
 * A screen is a flat tree. `type` is an HTML tag, "#text" (content in
 * `props.text`) or "#root" (theme tokens in its props).
 */
export type UIElement = {
  type: string;
  props: Record<string, string>;
  children: string[];
};

export type Spec = {
  root: string;
  elements: Record<string, UIElement>;
};

export const ROOT_KEY = "root";
export const TEXT = "#text";

export const EMPTY_SPEC: Spec = { root: "", elements: {} };

export const isEmptySpec = (spec: Spec): boolean => !spec.elements[spec.root]?.children.length;

/** The theme tokens of a screen, which live on its root. */
export const rootProps = (spec: Spec): Record<string, string> => spec.elements[spec.root || ROOT_KEY]?.props ?? {};
