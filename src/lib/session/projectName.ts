const MAX = 40;
const ASKING = /^(please\s+)?((create|make|build|design|draw|generate|show)\s+(me\s+)?|i (want|need)\s+)?(an?|the)\s+/i;

/** A short project name from what was asked for, so the list is readable. */
export function projectNameFrom(utterance: string): string {
  const first = utterance.trim().replace(ASKING, "").split(/[,.;:!?\n]/)[0].trim().replace(/\s+/g, " ");
  if (!/[\p{L}\p{N}]/u.test(first)) return "Untitled";
  const cut = first.length <= MAX ? first : first.slice(0, first.lastIndexOf(" ", MAX) > 0 ? first.lastIndexOf(" ", MAX) : MAX);
  return cut.charAt(0).toUpperCase() + cut.slice(1);
}
