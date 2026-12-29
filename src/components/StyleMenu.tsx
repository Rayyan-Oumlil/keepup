"use client";

import { useT } from "./i18n/Language";
import { rootProps, type Spec } from "@/lib/spec/types";
import { withTheme } from "@/lib/theme/apply";
import { FONTS, THEME_TOKENS_BY_NAME, themeName, themeVariables } from "@/lib/theme/css";
import { THEMES } from "@/lib/theme/themes";
import { CORNERS, styleLabel, titled } from "@/lib/theme/words";
import { Menu } from "./ui/Menu";

type Props = { spec: Spec; onApply: (change: (current: Spec) => Spec, label: string) => void };

export function StyleMenu({ spec, onApply }: Props) {
  const t = useT();
  const props = rootProps(spec);
  const theme = themeName(props);
  const tokens = THEME_TOKENS_BY_NAME[theme];
  const corners = props.radius ?? tokens.radius;
  const primary = themeVariables(props)["--primary"];
  const set = (name: string, value: string) => onApply((current) => withTheme(current, { [name]: value }), styleLabel(name, value, t));

  const fontSelect = (name: "font" | "headingfont", label: string) => (
    <label>
      {label}
      <select className="field" value={props[name] ?? tokens[name]} onChange={(e) => set(name, e.target.value)}>
        {Object.keys(FONTS).map((font) => <option key={font} value={font}>{titled(font)}</option>)}
      </select>
    </label>
  );

  return (
    <Menu label={t("Style")}>
      <div className="form">
        <label>
          {t("Theme")}
          <select className="field" aria-label={t("Theme")} value={theme} onChange={(e) => set("theme", e.target.value)}>
            {THEMES.map((name) => <option key={name} value={name}>{t(titled(name))}</option>)}
          </select>
        </label>
        <label>
          {t("Main colour")}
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
        {fontSelect("headingfont", t("Heading font"))}
        {fontSelect("font", t("Text font"))}
        <label>
          {t("Corners")}
          <select className="field" value={corners} onChange={(e) => set("radius", e.target.value)}>
            {!CORNERS.some(([, value]) => value === corners) && <option value={corners}>{t("As designed")}</option>}
            {CORNERS.map(([name, value]) => <option key={value} value={value}>{t(name)}</option>)}
          </select>
        </label>
      </div>
    </Menu>
  );
}
