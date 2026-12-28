import { ROOT_KEY, type Spec } from "@/lib/spec/types";
import { contrastRatio, readableOn, THEME_TOKENS_BY_NAME, themeVariables } from "./css";
import { THEMES, type Theme } from "./themes";

function replaceProps(spec: Spec, props: Record<string, string>): Spec {
  const key = spec.root || ROOT_KEY;
  const root = spec.elements[spec.root] ?? { type: "#root", props: {}, children: [] };
  return { root: key, elements: { ...spec.elements, [key]: { ...root, props } } };
}

/** The same screen with new theme tokens on its root. A preset clears the overrides. */
export function withTheme(spec: Spec, changes: Record<string, string>): Spec {
  return replaceProps(spec, changes.theme ? changes : { ...spec.elements[spec.root]?.props, ...changes });
}

const hex = (channel: number) => Math.round(channel).toString(16).padStart(2, "0");

/** The same hue, moved towards white until it reads on a dark background. */
function legibleOnDark(colour: string, background: string): string {
  const full = colour.length === 4 ? [...colour.slice(1)].map((c) => c + c).join("") : colour.slice(1);
  const channels = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  for (let mix = 0; mix < 1; mix += 0.05) {
    const lighter = `#${channels.map((c) => hex(c + (255 - c) * mix)).join("")}`;
    if (contrastRatio(lighter, background) >= 4.5) return lighter;
  }
  return "#ffffff";
}

type Props = Record<string, string>;
type Mode = "dark" | "light";

const modeOf = (props: Props): Mode => (readableOn(themeVariables(props)["--background"]) === "#ffffff" ? "dark" : "light");

/**
 * The same look, darker or lighter: fonts, corners and main colour stay, and going
 * back restores what was there. `light` is the theme to use if none was remembered.
 */
function inMode(props: Props, mode: Mode, light = "paper"): Props {
  const theme = (THEMES.includes(props.theme as Theme) ? props.theme : THEMES[0]) as Theme;
  const tokens = THEME_TOKENS_BY_NAME[theme];
  const primary = themeVariables(props)["--primary"];
  const kept = {
    ...props,
    font: props.font ?? tokens.font,
    headingfont: props.headingfont ?? tokens.headingfont,
    radius: props.radius ?? tokens.radius,
  };

  if (mode === "dark") {
    const background = THEME_TOKENS_BY_NAME.ink.colors.background;
    return { ...kept, theme: "ink", lighttheme: theme, lightprimary: primary, primary: legibleOnDark(primary, background) };
  }
  const { lighttheme, lightprimary, ...rest } = kept as Props;
  // A colour picked while dark is the person's choice, so it stays.
  const untouched = lightprimary && primary === legibleOnDark(lightprimary, tokens.colors.background);
  return { ...rest, theme: lighttheme ?? light, primary: untouched ? lightprimary : primary };
}

export const withMode = (spec: Spec, mode: Mode): Spec => replaceProps(spec, inMode(spec.elements[spec.root]?.props ?? {}, mode));

/**
 * Root tokens after a model changes the theme of an existing screen. Switching only
 * between light and dark keeps the screen's own look; anything more is a new look.
 */
export function themeProps(props: Props, tokens: Props): Props {
  const next = { ...props, ...tokens };
  const onlyMode = Boolean(tokens.theme) && Object.keys(tokens).every((name) => name === "theme" || name === "textscale");
  if (!onlyMode || modeOf(props) === modeOf(next)) return next;
  return { ...inMode(props, modeOf(next), tokens.theme), ...(tokens.textscale && { textscale: tokens.textscale }) };
}
