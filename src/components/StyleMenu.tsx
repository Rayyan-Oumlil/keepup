"use client";

import type { Spec } from "@/lib/spec/types";
import { withTheme } from "@/lib/theme/apply";
import { FONTS, THEME_TOKENS_BY_NAME, themeVariables } from "@/lib/theme/css";
import { THEMES, type Theme } from "@/lib/theme/themes";
import { Menu } from "./ui/Menu";

const CORNERS = [["Square", "0"], ["Slight", "0.375rem"], ["Round", "0.75rem"], ["Very round", "1.25rem"]] as const;

type Props = { spec: Spec; onApply: (change: (current: Spec) => Spec, label: string) => void };

export function StyleMenu({ spec, onApply }: Props) {
  const props = spec.elements[spec.root]?.props ?? {};
  const theme = (props.theme as Theme) ?? THEMES[0];
  const tokens = THEME_TOKENS_BY_NAME[theme] ?? THEME_TOKENS_BY_NAME[THEMES[0]];
  const primary = themeVariables(props)["--primary"];
  const set = (name: string, value: string) => onApply((current) => withTheme(current, { [name]: value }), `${name}: ${value}`);

  const fontSelect = (name: "font" | "headingfont", label: string) => (
    <label>
      {label}
      <select className="field" value={props[name] ?? tokens[name]} onChange={(e) => set(name, e.target.value)}>
        {Object.keys(FONTS).map((font) => <option key={font}>{font}</option>)}
      </select>
    </label>
  );

  return (
    <Menu label="Style">
      <div className="form">
        <label>
          Theme
          <select className="field" aria-label="Theme" value={theme} onChange={(e) => set("theme", e.target.value)}>
            {THEMES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>
          Main colour
          <input
            // Remounted when the colour changes elsewhere; "change" fires once, when the picker closes.
            key={primary}
            type="color"
            defaultValue={primary}
            ref={(node) => {
              if (node) node.onchange = () => set("primary", node.value);
            }}
          />
        </label>
        {fontSelect("headingfont", "Heading font")}
        {fontSelect("font", "Text font")}
        <label>
          Corners
          <select className="field" value={props.radius ?? tokens.radius} onChange={(e) => set("radius", e.target.value)}>
            {!CORNERS.some(([, value]) => value === (props.radius ?? tokens.radius)) && <option>{props.radius ?? tokens.radius}</option>}
            {CORNERS.map(([name, value]) => <option key={value} value={value}>{name}</option>)}
          </select>
        </label>
      </div>
    </Menu>
  );
}
