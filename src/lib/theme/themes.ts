export const THEMES = ["paper", "ink", "studio", "clay"] as const;
export type Theme = (typeof THEMES)[number];
