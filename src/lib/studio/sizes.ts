/** How far the draggable edges of the studio can go. */
export const RAIL = { normal: 208, min: 150, max: 420, hideBelow: 90 } as const;
export const SCREEN_MIN = 320;

/** Dragged narrow enough, the history hides; otherwise it stays readable. */
export function railWidth(wanted: number): number {
  if (wanted < RAIL.hideBelow) return 0;
  return Math.round(Math.min(RAIL.max, Math.max(RAIL.min, wanted)));
}

export function screenWidth(wanted: number, available: number): number {
  return Math.round(Math.min(Math.max(SCREEN_MIN, available), Math.max(SCREEN_MIN, wanted)));
}
