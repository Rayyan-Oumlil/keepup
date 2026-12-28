/** Changing Tailwind class lists one intent at a time. */
const SIZES = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl", "8xl"];
const PADDING = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 16];
const SIZE = /^((?:[\w-]+:)*)text-(xs|sm|base|lg|xl|[2-8]xl)$/;
const PAD = /^((?:[\w-]+:)*)(p|px|py)-(\d+)$/;

const split = (classes: string) => classes.split(/\s+/).filter(Boolean);
const step = <T>(scale: readonly T[], value: T, by: 1 | -1) =>
  scale[Math.min(scale.length - 1, Math.max(0, scale.indexOf(value) + by))];

export const hasTextSize = (classes: string) => split(classes).some((c) => SIZE.test(c));

export function resizeText(classes: string, by: 1 | -1): string {
  return split(classes)
    .map((c) => c.replace(SIZE, (_, prefix: string, size: string) => `${prefix}text-${step(SIZES, size, by)}`))
    .join(" ");
}

export function resizePadding(classes: string, by: 1 | -1): string {
  return split(classes)
    .map((c) =>
      c.replace(PAD, (whole, prefix: string, side: string, value: string) =>
        PADDING.includes(Number(value)) ? `${prefix}${side}-${step(PADDING, Number(value), by)}` : whole,
      ),
    )
    .join(" ");
}

export const addClasses = (classes: string, added: string) => [...new Set([...split(classes), ...split(added)])].join(" ");
