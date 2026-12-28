/** A scripted stand-in for a model, for trying the app and for tests. */
import { serialize } from "@/lib/html/serialize";
import type { GenerateRequest } from "@/lib/session/request";
import { failureChunk } from "@/lib/session/wire";
import { isEmptySpec } from "@/lib/spec/types";
import { FALLBACK_SCREEN, SCREENS, TESTIMONIALS } from "./demoScreens";

const COLOURS: Record<string, string> = { green: "#16a34a", blue: "#2563eb", red: "#dc2626", orange: "#ea580c" };
const HELP = "The demo model only knows a few requests. Add an API key in Settings to use a real one.";
const CHUNK = 48;

/** Visibly marks an element's classes: the stand-in for a rewrite of what was picked. */
const ringed = (classes = "") => `${classes} ring-2 ring-primary`.trim();

export function demoReply({ utterance, spec, scope, pins }: GenerateRequest): string {
  const screen = SCREENS.find((s) => s.match.test(utterance));
  if (isEmptySpec(spec)) return screen?.html ?? FALLBACK_SCREEN;
  if (pins) {
    return pins
      .map((key) => `<kp-edit target="${key}" mode="attrs" class="${ringed(spec.elements[key]?.props.class).replace(/"/g, "'")}"></kp-edit>`)
      .join("");
  }
  if (scope) {
    const element = spec.elements[scope];
    const marked = { ...element, props: { ...element.props, class: ringed(element.props.class) } };
    return serialize({ root: scope, elements: { ...spec.elements, [scope]: marked } }, { keys: true });
  }
  if (/testimonial|quote/i.test(utterance)) return `<kp-edit target="root" mode="append">${TESTIMONIALS}</kp-edit>`;
  const colour = Object.keys(COLOURS).find((c) => utterance.toLowerCase().includes(c));
  if (colour) return `<kp-theme primary="${COLOURS[colour]}"></kp-theme>`;
  if (/\bdark(er)?\b/i.test(utterance)) return '<kp-theme theme="ink"></kp-theme>';
  if (/\blight(er)?\b/i.test(utterance)) return '<kp-theme theme="paper"></kp-theme>';
  if (/smaller text|text smaller/i.test(utterance)) return '<kp-theme textscale="0.9"></kp-theme>';
  if (screen) return `<kp-page>${screen.html}</kp-page>`;
  return failureChunk(HELP);
}

export function demoChunks(request: GenerateRequest): string[] {
  const reply = demoReply(request);
  return Array.from({ length: Math.ceil(reply.length / CHUNK) }, (_, i) => reply.slice(i * CHUNK, (i + 1) * CHUNK));
}
