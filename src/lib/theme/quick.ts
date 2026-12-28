/** One-press restyles. They only change theme tokens, so no model is needed. */
import type { Spec } from "@/lib/spec/types";
import { withMode } from "./apply";
import { themeVariables } from "./css";

export type QuickStyle = { label: string; changes: Record<string, string> };

const CORNERS = ["0", "0.375rem", "0.75rem", "1.25rem"];
const COLOURS = ["#2b3ff2", "#0b7a5c", "#b4400b", "#0e7490", "#be123c"];

/** The CSS radius as a number of rem, to compare theme values with the steps. */
const size = (value: string) => parseFloat(value) || 0;

const modeChip = (mode: "dark" | "light", spec: Spec): QuickStyle => ({
  label: mode === "dark" ? "Make it dark" : "Make it light",
  changes: withMode(spec, mode).elements[spec.root].props,
});

export function quickStyles(spec: Spec): QuickStyle[] {
  const props = spec.elements[spec.root]?.props ?? {};
  const variables = themeVariables(props);
  const radius = size(variables["--radius"]);
  const rounder = CORNERS.find((value) => size(value) > radius);
  const sharper = [...CORNERS].reverse().find((value) => size(value) < radius);
  const colour = COLOURS[(COLOURS.indexOf(variables["--primary"]) + 1) % COLOURS.length];

  return [
    props.theme === "ink" ? modeChip("light", spec) : modeChip("dark", spec),
    ...(rounder ? [{ label: "Rounder", changes: { radius: rounder } }] : []),
    ...(sharper ? [{ label: "Sharper", changes: { radius: sharper } }] : []),
    { label: "Another colour", changes: { primary: colour } },
  ];
}
