/** Design tokens shared by the preview and the exported project. */
import { THEMES, type Theme } from "./themes";

export const FONTS = {
  geist: { family: "'Geist Variable', ui-sans-serif, system-ui, sans-serif", package: "@fontsource-variable/geist" },
  inter: { family: "'Inter Variable', ui-sans-serif, system-ui, sans-serif", package: "@fontsource-variable/inter" },
  fraunces: { family: "'Fraunces Variable', Georgia, serif", package: "@fontsource-variable/fraunces" },
  "space-grotesk": { family: "'Space Grotesk Variable', ui-sans-serif, sans-serif", package: "@fontsource-variable/space-grotesk" },
  system: { family: "ui-sans-serif, system-ui, sans-serif", package: null },
} as const;

export type FontName = keyof typeof FONTS;

type Tokens = {
  colors: Record<string, string>;
  radius: string;
  font: FontName;
  headingfont: FontName;
};

const palette = (
  background: string, foreground: string, card: string, primary: string, primaryForeground: string,
  secondary: string, muted: string, mutedForeground: string, border: string, destructive: string,
) => ({
  background, foreground, card, "card-foreground": foreground, primary, "primary-foreground": primaryForeground,
  secondary, "secondary-foreground": foreground, muted, "muted-foreground": mutedForeground, accent: secondary,
  "accent-foreground": foreground, destructive, border, input: border, ring: primary,
});

export const THEME_TOKENS_BY_NAME: Record<Theme, Tokens> = {
  paper: {
    colors: palette("#faf7f0", "#23201a", "#ffffff", "#1f5c45", "#ffffff", "#efe8d8", "#f0ebdf", "#645c4e", "#e3dcca", "#a8321e"),
    radius: "0.5rem", font: "inter", headingfont: "fraunces",
  },
  ink: {
    colors: palette("#0e1014", "#eceef2", "#171a21", "#c6f24e", "#12160a", "#252a34", "#1f232c", "#9aa2b0", "#2a2f3a", "#ff6b6b"),
    radius: "0.75rem", font: "geist", headingfont: "space-grotesk",
  },
  studio: {
    colors: palette("#ffffff", "#0a0a14", "#ffffff", "#2b3ff2", "#ffffff", "#eef0fd", "#f4f5fa", "#51556c", "#dcdeea", "#c4143f"),
    radius: "0.375rem", font: "geist", headingfont: "geist",
  },
  clay: {
    colors: palette("#f3e3d6", "#3b1f16", "#fcf2e9", "#9d3c1f", "#fff6ee", "#e9d0bc", "#ecd7c6", "#70483a", "#ddbfa8", "#a11212"),
    radius: "1.25rem", font: "inter", headingfont: "fraunces",
  },
};

const isTheme = (value: unknown): value is Theme => THEMES.includes(value as Theme);
const fontOf = (value: string | undefined, fallback: FontName): FontName =>
  value && Object.hasOwn(FONTS, value) ? (value as FontName) : fallback;

function luminanceOf(hex: string): number {
  const full = hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join("")}` : hex;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(full.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [high, low] = [luminanceOf(a), luminanceOf(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** Black or white, whichever reads better on the colour. */
export const readableOn = (hex: string): string => (contrastRatio(hex, "#000000") > contrastRatio(hex, "#ffffff") ? "#000000" : "#ffffff");

/** Tailwind's text sizes in rem, so that one number can scale all of them. */
const TEXT_SIZES = { xs: 0.75, sm: 0.875, base: 1, lg: 1.125, xl: 1.25, "2xl": 1.5, "3xl": 1.875, "4xl": 2.25, "5xl": 3, "6xl": 3.75, "7xl": 4.5, "8xl": 6, "9xl": 8 };

/** The CSS variables for a screen, from the theme on its root plus any overrides. */
export function themeVariables(props: Record<string, string> = {}): Record<string, string> {
  const theme = THEME_TOKENS_BY_NAME[isTheme(props.theme) ? props.theme : THEMES[0]];
  const colors: Record<string, string> = { ...theme.colors };
  if (props.primary) Object.assign(colors, { primary: props.primary, ring: props.primary, "primary-foreground": readableOn(props.primary) });
  return {
    ...Object.fromEntries(Object.entries(colors).map(([name, value]) => [`--${name}`, value])),
    "--radius": props.radius ?? theme.radius,
    "--font-body": FONTS[fontOf(props.font, theme.font)].family,
    "--font-head": FONTS[fontOf(props.headingfont, theme.headingfont)].family,
    // Always set: the preview only overwrites variables, it never removes them.
    "--text-scale": String(Number(props.textscale) || 1),
  };
}

export const fontsUsed = (props: Record<string, string> = {}): FontName[] => {
  const theme = THEME_TOKENS_BY_NAME[isTheme(props.theme) ? props.theme : THEMES[0]];
  return [...new Set([fontOf(props.font, theme.font), fontOf(props.headingfont, theme.headingfont)])];
};

const COLOR_NAMES = Object.keys(THEME_TOKENS_BY_NAME.paper.colors);

/** Tailwind v4 theme that points utilities such as `bg-primary` at the variables. */
export const TAILWIND_THEME = `@theme inline {
${COLOR_NAMES.map((name) => `  --color-${name}: var(--${name});`).join("\n")}
  --radius-sm: calc(var(--radius) * 0.5);
  --radius-md: calc(var(--radius) * 0.75);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  --radius-2xl: calc(var(--radius) * 1.8);
  --font-sans: var(--font-body);
  --font-heading: var(--font-head);
${Object.entries(TEXT_SIZES).map(([name, rem]) => `  --text-${name}: calc(${rem}rem * var(--text-scale, 1));`).join("\n")}
}
@layer base {
  * { border-color: var(--border); }
  body { background: var(--background); color: var(--foreground); font-family: var(--font-body); font-size: calc(1rem * var(--text-scale, 1)); }
  h1, h2, h3, h4 { font-family: var(--font-head); }
  button { cursor: pointer; }
  [data-icon] { display: inline-flex; width: 1em; height: 1em; flex-shrink: 0; }
  [data-icon] > svg { width: 100%; height: 100%; }
}`;

export const rootCss = (props: Record<string, string> = {}): string =>
  `:root {\n${Object.entries(themeVariables(props)).map(([name, value]) => `  ${name}: ${value};`).join("\n")}\n}`;
