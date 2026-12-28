import { fontPackages, rootCss, TAILWIND_THEME } from "@/lib/theme/css";

/** The stylesheet an exported screen needs: Tailwind, its fonts and its tokens. */
export function themeStylesheet(props: Record<string, string> = {}): string {
  const fonts = fontPackages(props)
    .map((name) => `@import "${name}";`)
    .join("\n");
  return `@import "tailwindcss";\n${fonts}\n\n${rootCss(props)}\n\n${TAILWIND_THEME}\n`;
}
