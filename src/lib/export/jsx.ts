/** One element of the tree as JSX. */
import { icons } from "lucide";
import { TAGS, VOID } from "@/lib/html/allow";
import { TEXT, type Spec, type UIElement } from "@/lib/spec/types";

const PLACEHOLDER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a8f9b" stop-opacity=".34"/><stop offset="1" stop-color="#8a8f9b" stop-opacity=".1"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><g fill="none" stroke="#8a8f9b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".75"><rect x="166" y="122" width="68" height="56" rx="9"/><circle cx="186" cy="140" r="6"/><path d="M170 176l24-24 14 14 12-12 14 14"/></g></svg>';
export const PLACEHOLDER_SRC = `data:image/svg+xml,${encodeURIComponent(PLACEHOLDER_SVG)}`;

export type Used = { icons: Set<string>; placeholder: boolean; style?: boolean };

const RENAMED: Record<string, string> = {
  class: "className", for: "htmlFor", tabindex: "tabIndex", colspan: "colSpan", rowspan: "rowSpan",
  readonly: "readOnly", datetime: "dateTime",
};
const BOOLEAN = new Set(["checked", "disabled", "readonly", "required", "multiple", "open"]);
const NUMERIC = new Set(["rows", "cols", "colspan", "rowspan", "tabindex"]);
const FORM_FIELDS = new Set(["input", "textarea", "select"]);
/** Only meaningful to the editor. */
const EDITOR_ONLY = new Set(["data-icon", "data-name", "data-section"]);

/** Attributes React only types on some elements. Anything not listed fits everywhere. */
const ONLY_ON: Record<string, string[]> = {
  alt: ["img", "input"], type: ["button", "input", "a"], name: ["button", "input", "select", "textarea", "form", "fieldset"],
  placeholder: ["input", "textarea"], value: ["button", "input", "textarea", "select", "option", "li", "progress", "meter"],
  for: ["label"], checked: ["input"], disabled: ["button", "input", "select", "textarea", "option", "fieldset"],
  readonly: ["input", "textarea"], required: ["input", "select", "textarea"], multiple: ["input", "select"],
  rows: ["textarea"], cols: ["textarea"], colspan: ["td", "th"], rowspan: ["td", "th"], min: ["input", "meter"],
  max: ["input", "meter", "progress"], step: ["input"], href: ["a"], src: ["img", "input"], open: ["details"],
  label: ["option"], scope: ["td", "th"], datetime: ["time"],
};
const SVG = new Set([...TAGS.values()].slice([...TAGS.values()].indexOf("svg")));
const SIZED = new Set(["img", "input"]);
const SVG_ONLY = new Set([
  "viewBox", "d", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "cx", "cy",
  "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "points", "transform", "opacity", "fill-opacity", "stroke-opacity",
  "fill-rule", "clip-rule", "offset", "stop-color", "stop-opacity", "gradientUnits", "preserveAspectRatio", "xmlns",
  "text-anchor", "font-size", "font-weight", "dominant-baseline",
]);

function fits(tag: string, name: string, value: string): boolean {
  if (SVG_ONLY.has(name)) return SVG.has(tag);
  if (name === "width" || name === "height") return SVG.has(tag) || SIZED.has(tag);
  if (name === "title" || name === "dir") return !SVG.has(tag);
  if (name === "type" && tag === "button") return ["button", "submit", "reset"].includes(value);
  return !Object.hasOwn(ONLY_ON, name) || ONLY_ON[name].includes(tag);
}

const NUMERIC_ARIA = /^aria-(valuenow|valuemin|valuemax|level|posinset|setsize|colcount|colindex|colspan|rowcount|rowindex|rowspan)$/;
const BOOLEAN_ARIA = /^aria-(atomic|busy|disabled|expanded|hidden|modal|multiline|multiselectable|readonly|required|selected)$/;
/** Attributes React types as a fixed set of words. */
const CHOICES: Record<string, string> = {
  "stroke-linecap": "butt round square inherit", "stroke-linejoin": "miter round bevel inherit",
  "fill-rule": "nonzero evenodd inherit", "text-anchor": "start middle end inherit",
  "dominant-baseline": "auto use-script no-change reset-size ideographic alphabetic hanging mathematical central middle text-after-edge text-before-edge inherit",
  "aria-current": "page step location date time true false", "aria-live": "off assertive polite",
  "aria-pressed": "true false mixed", "aria-checked": "true false mixed", "aria-haspopup": "true false menu listbox tree grid dialog",
  "aria-invalid": "true false grammar spelling", "aria-orientation": "horizontal vertical",
  "aria-sort": "none ascending descending other", "aria-autocomplete": "none inline list both", "aria-relevant": "all",
  "aria-dropeffect": "none",
};

function ariaAttribute(name: string, value: string): string | null {
  if (NUMERIC_ARIA.test(name)) return value.trim() && Number.isFinite(Number(value)) ? `${name}={${Number(value)}}` : null;
  if (BOOLEAN_ARIA.test(name)) return value === "true" || value === "false" ? `${name}="${value}"` : null;
  return `${name}=${quoted(value)}`;
}

const camel = (name: string) => name.replace(/[-:](\w)/g, (_, c: string) => c.toUpperCase());

const quoted = (value: string) => (/["\\\n\r]|&\w+;|&#/.test(value) ? `{${JSON.stringify(value)}}` : `"${value}"`);

/** Properties React types as free strings. Any other one needs a cast, or a bad value would not compile. */
export const PLAIN_STYLES: ReadonlySet<string> = new Set([
  "width", "height", "minWidth", "minHeight", "maxWidth", "maxHeight", "margin", "marginTop", "marginRight",
  "marginBottom", "marginLeft", "padding", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "top", "right",
  "bottom", "left", "gap", "color", "background", "backgroundColor", "backgroundImage", "borderColor", "borderRadius",
  "boxShadow", "opacity", "transform", "transformOrigin", "transition", "animation", "animationDelay",
  "animationDuration", "fontSize", "letterSpacing", "lineHeight", "flexBasis", "gridTemplateColumns",
  "gridTemplateRows", "gridColumn", "gridArea", "aspectRatio", "filter", "backdropFilter", "clipPath",
]);

function styleExpression(value: string, used: Used): string {
  const rules = value
    .split(";")
    .map((rule) => rule.split(/:(.*)/s).map((part) => part?.trim()))
    .filter(([name, set]) => name && set);
  // A repeated property is a CSS fallback; an object may name it once, so the last one wins.
  const entries = [...new Map(rules.map(([name, set]) => [name.toLowerCase(), [name, set]])).values()]
    .map(([name, set]) => {
      const key = name.startsWith("--") ? JSON.stringify(name) : camel(name.replace(/^-ms-/, "ms-"));
      const written = /^("--[\w-]+"|[A-Za-z_$][\w$]*)$/.test(key) ? key : JSON.stringify(key);
      return { plain: PLAIN_STYLES.has(key), source: `${written}: ${JSON.stringify(set)}` };
    });
  const object = `{ ${entries.map((e) => e.source).join(", ")} }`;
  if (entries.every((e) => e.plain)) return `{${object}}`;
  used.style = true;
  return `{${object} as object as CSSProperties}`;
}

function attribute(element: UIElement, name: string, value: string, used: Used): string | null {
  if (EDITOR_ONLY.has(name) || name === "selected" || !fits(element.type, name, value)) return null;
  if (Object.hasOwn(CHOICES, name)) return CHOICES[name].split(" ").includes(value) ? `${camel(name)}="${value}"` : null;
  if (name.startsWith("aria-")) return ariaAttribute(name, value);
  if (name === "style") return `style=${styleExpression(value, used)}`;
  if (NUMERIC.has(name)) {
    return Number.isFinite(Number(value)) ? `${RENAMED[name] ?? name}={${Number(value)}}` : null;
  }
  const field = FORM_FIELDS.has(element.type);
  if (name === "checked" && field) return "defaultChecked";
  if (BOOLEAN.has(name)) return RENAMED[name] ?? name;
  if (name === "value" && field) return `defaultValue=${quoted(value)}`;
  const jsxName = RENAMED[name] ?? (name.startsWith("aria-") || name.startsWith("data-") ? name : camel(name));
  return `${jsxName}=${quoted(value)}`;
}

const iconName = (name: string) => {
  const pascal = name.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase());
  return Object.hasOwn(icons, pascal) ? pascal : "Circle";
};

/** JSX collapses and trims whitespace differently from HTML, so risky text is written as a string. */
const textExpression = (text: string) =>
  /[{}<>&]|^\s|\s$|\s\s|\n/.test(text) ? `{${JSON.stringify(text)}}` : text;

export function toJsx(spec: Spec, key: string, used: Used, depth: number): string {
  const element = spec.elements[key];
  const pad = "  ".repeat(depth);
  if (!element) return "";
  if (element.type === TEXT) return `${pad}${textExpression(element.props.text)}`;

  const icon = element.props["data-icon"] ? iconName(element.props["data-icon"]) : null;
  if (icon) used.icons.add(icon);
  // An <i> or <span> only holds the icon, so the icon component can stand in for it.
  if (icon && (element.type === "i" || element.type === "span")) {
    const svg: UIElement = { ...element, type: "svg" };
    const attributes = Object.entries(element.props)
      .map(([n, v]) => attribute(svg, n, v, used))
      .filter(Boolean);
    if (!element.props["aria-label"] && !element.props["aria-hidden"]) attributes.push('aria-hidden="true"');
    return `${pad}<${icon}${attributes.map((a) => ` ${a}`).join("")} />`;
  }

  const attributes = Object.entries(element.props)
    .map(([name, value]) => attribute(element, name, value, used))
    .filter((a): a is string => a !== null);
  if (element.type === "img" && !element.props.src) {
    used.placeholder = true;
    attributes.push("src={PLACEHOLDER}");
  }
  let { children } = element;
  if (element.type === "textarea" && children.length) {
    // Text inside wins over a value attribute, and JSX allows only one of them.
    const value = attributes.findIndex((a) => a.startsWith("defaultValue="));
    if (value >= 0) attributes.splice(value, 1);
    attributes.push(`defaultValue=${quoted(children.map((c) => spec.elements[c]?.props.text ?? "").join(""))}`);
    children = [];
  }

  const open = `<${element.type}${attributes.map((a) => ` ${a}`).join("")}`;
  // Like the preview, a button or link with an icon shows the icon inside itself.
  if (icon && !VOID.has(element.type)) return `${pad}${open}>\n${pad}  <${icon} aria-hidden="true" />\n${pad}</${element.type}>`;
  if (VOID.has(element.type) || !children.length) return `${pad}${open} />`;
  const only = children.length === 1 ? spec.elements[children[0]] : undefined;
  if (only?.type === TEXT) {
    const line = `${pad}${open}>${textExpression(only.props.text)}</${element.type}>`;
    if (line.length <= 110 || element.type === "pre") return line;
  }
  const inner = children.map((c) => toJsx(spec, c, used, depth + 1)).join("\n");
  return `${pad}${open}>\n${inner}\n${pad}</${element.type}>`;
}
