/** Several elements picked at once, each with a number the sentence can use. */
export const MAX_PINS = 5;

export function togglePin(pins: readonly string[], key: string): string[] {
  if (pins.includes(key)) return pins.filter((p) => p !== key);
  return pins.length < MAX_PINS ? [...pins, key] : [...pins];
}
