import { LIMITS } from "@/lib/spec/limits";
import { FONTS } from "@/lib/theme/css";
import { THEMES } from "@/lib/theme/themes";

/** What model-written or pasted markup is allowed to keep. Everything else is dropped. */
const HTML_TAGS = [
  "div", "span", "p", "h1", "h2", "h3", "h4", "h5", "h6", "section", "header", "footer", "main", "nav", "aside",
  "article", "ul", "ol", "li", "a", "button", "input", "textarea", "select", "option", "label", "form", "fieldset",
  "legend", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "img", "figure", "figcaption",
  "blockquote", "pre", "code", "em", "strong", "b", "i", "u", "s", "small", "br", "hr", "sup", "sub", "dl", "dt",
  "dd", "details", "summary", "progress", "meter", "time", "mark", "kbd", "address",
];

export const SVG_TAGS = [
  "svg", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "g", "defs", "linearGradient",
  "radialGradient", "stop", "text", "tspan",
];

/** Lower-case spelling to the spelling the DOM expects. */
export const TAGS = new Map([...HTML_TAGS, ...SVG_TAGS].map((tag) => [tag.toLowerCase(), tag]));

/** Removed together with their content. Other unknown tags keep their children. */
export const SKIPPED = new Set([
  "script", "style", "iframe", "frame", "frameset", "object", "embed", "template", "noscript", "head", "title",
  "meta", "link", "base", "canvas", "video", "audio", "portal", "foreignobject",
]);

export const VOID = new Set(["img", "input", "br", "hr"]);

export const INLINE = new Set(["a", "span", "strong", "em", "b", "i", "u", "s", "small", "code", "mark", "sup", "sub", "kbd", "time"]);

export const SVG_ATTRIBUTES = [
  "viewBox", "d", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "cx",
  "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "points", "transform", "opacity", "fill-opacity",
  "stroke-opacity", "fill-rule", "clip-rule", "offset", "stop-color", "stop-opacity", "gradientUnits",
  "preserveAspectRatio", "xmlns", "text-anchor", "font-size", "font-weight", "dominant-baseline",
];

const ATTRIBUTES = [
  "class", "id", "role", "title", "alt", "type", "name", "placeholder", "value", "for", "checked", "disabled",
  "selected", "readonly", "required", "multiple", "rows", "cols", "colspan", "rowspan", "min", "max", "step",
  "width", "height", "href", "src", "style", "open", "label", "scope", "datetime", "lang", "dir", "tabindex",
  "data-icon", "data-section", "data-name", "data-page",
  ...SVG_ATTRIBUTES,
];

const ATTRIBUTE_NAMES = new Map(ATTRIBUTES.map((name) => [name.toLowerCase(), name]));

const SAFE_HREF = /^(#|\/(?!\/)|https?:|mailto:|tel:)/i;
const SAFE_SRC = /^(data:image\/(png|jpe?g|gif|webp|svg\+xml)[;,]|https?:|\/(?!\/)|\.{0,2}\/|[\w-]+\.(png|jpe?g|gif|webp|svg)$)/i;
/** `url()` and escapes are how a style attribute reaches the network. */
const UNSAFE_STYLE = /url\s*\(|expression\s*\(|@import|javascript:|image-set|\\/i;

export function cleanAttributes(raw: Record<string, string>): Record<string, string> {
  const clean: [string, string][] = [];
  for (const [rawName, value] of Object.entries(raw)) {
    const lower = rawName.toLowerCase();
    const name = lower.startsWith("aria-") && /^aria-[a-z]+$/.test(lower) ? lower : ATTRIBUTE_NAMES.get(lower);
    // Longer values cannot be saved: half a picture or half a path is no use either.
    if (!name || value.length > LIMITS.value) continue;
    if (name === "href" && !SAFE_HREF.test(value)) continue;
    if (name === "src" && !SAFE_SRC.test(value)) continue;
    if (name === "style" && UNSAFE_STYLE.test(value)) continue;
    clean.push([name, value]);
  }
  return Object.fromEntries(clean);
}

const oneOf = (names: readonly string[]) => new RegExp(`^(${names.join("|")})$`);

export const THEME_TOKENS: Record<string, RegExp> = {
  theme: oneOf(THEMES),
  primary: /^#[0-9a-f]{3}([0-9a-f]{3})?$/i,
  radius: /^\d(\.\d{1,3})?rem$|^0$/,
  font: oneOf(Object.keys(FONTS)),
  headingfont: oneOf(Object.keys(FONTS)),
  textscale: /^(0\.[7-9]\d?|1(\.[0-4]\d?)?)$/,
};
