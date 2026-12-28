// Turns the component screens the reference cases were written against into HTML
// screens with the same element keys, so the expected answers still apply.
import { TEXT, type Spec, type UIElement } from "../src/lib/spec/types";

export type ComponentScreen = {
  root: string;
  elements: Record<string, { type: string; props: Record<string, unknown>; children: string[] }>;
};

type Converted = Record<string, UIElement>;

export function fromComponents(screen: ComponentScreen): Spec {
  const elements: Converted = { root: { type: "#root", props: {}, children: [screen.root] } };

  const textNode = (key: string, value: unknown): string => {
    elements[key] = { type: TEXT, props: { text: String(value) }, children: [] };
    return key;
  };
  const put = (key: string, type: string, props: Record<string, unknown>, children: string[] = []) => {
    const clean = Object.entries(props)
      .filter(([, value]) => value !== undefined && value !== null && value !== false)
      .map(([name, value]) => [name, String(value)]);
    elements[key] = { type, props: Object.fromEntries(clean), children };
  };
  const labelled = (key: string, type: string, props: Record<string, unknown>, text: unknown) =>
    put(key, type, props, [textNode(`${key}_t`, text)]);

  for (const [key, { type, props, children }] of Object.entries(screen.elements)) {
    switch (type) {
      case "Grid":
        put(key, "div", { class: `grid grid-cols-${props.columns ?? 2} gap-4` }, children);
        break;
      case "Card": {
        const head = props.title ? [`${key}_title`] : [];
        if (props.title) labelled(`${key}_title`, "h3", { class: "font-semibold" }, props.title);
        const sub = props.description ? [`${key}_desc`] : [];
        if (props.description) labelled(`${key}_desc`, "p", { class: "text-muted-foreground" }, props.description);
        put(key, "div", { class: "rounded-xl border shadow-sm p-6" }, [...head, ...sub, ...children]);
        break;
      }
      case "Heading":
        labelled(key, props.level ? String(props.level) : "h2", {}, props.text);
        break;
      case "Text":
        labelled(key, "p", {}, props.text);
        break;
      case "Button":
        labelled(key, "button", {}, props.label);
        break;
      case "Link":
        labelled(key, "a", { href: "#" }, props.label);
        break;
      case "Badge":
        labelled(key, "span", { class: "rounded-full px-2" }, props.text);
        break;
      case "Input":
        put(key, "input", { type: props.type, name: props.name, placeholder: props.placeholder, "aria-label": props.label });
        break;
      case "Checkbox":
        put(key, "input", { type: "checkbox", name: props.name, "aria-label": props.label });
        break;
      case "Switch":
        put(key, "button", { role: "switch", name: props.name, "aria-label": props.label });
        break;
      case "Avatar":
        put(key, "img", { class: "rounded-full", "data-name": props.name, alt: props.name });
        break;
      case "Table": {
        const columns = (props.columns ?? []) as string[];
        const rows = (props.rows ?? []) as string[][];
        const row = (prefix: string, cell: string, values: string[]) => {
          put(prefix, "tr", {}, values.map((v, i) => (labelled(`${prefix}_${i}`, cell, {}, v), `${prefix}_${i}`)));
          return prefix;
        };
        put(`${key}_head`, "thead", {}, [row(`${key}_h`, "th", columns)]);
        put(`${key}_body`, "tbody", {}, rows.map((r, i) => row(`${key}_r${i}`, "td", r)));
        put(key, "table", {}, [`${key}_head`, `${key}_body`]);
        break;
      }
      default:
        put(key, "div", { class: "flex flex-col gap-4" }, children);
    }
  }
  return { root: "root", elements };
}
