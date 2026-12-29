/** How the look of a screen is named to the person, in the style menu and in the history. */

export const CORNERS = [["Square", "0"], ["Slight", "0.375rem"], ["Round", "0.75rem"], ["Very round", "1.25rem"]] as const;

const NAMES: Record<string, string> = {
  theme: "Theme",
  primary: "Main colour",
  headingfont: "Heading font",
  font: "Text font",
  radius: "Corners",
};

/** "space-grotesk" as "Space Grotesk". */
export const titled = (value: string): string =>
  value.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

export function styleLabel(name: string, value: string, t: (text: string) => string = String): string {
  const corner = name === "radius" ? CORNERS.find(([, size]) => size === value)?.[0] : undefined;
  return `${t(NAMES[name] ?? titled(name))}: ${t(corner ?? titled(value))}`;
}
