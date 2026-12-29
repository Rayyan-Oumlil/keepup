const MAX = 40;
const ASKING = /^(please\s+)?((create|make|build|design|draw|generate|show)\s+(me\s+)?|i (want|need)\s+)?(an?|the)\s+/i;
const EN_DEMANDANT = /^(s'il (te|vous) pla[iî]t,?\s+)?((crée|cree|fais|dessine|génère|construis|montre)(-moi)?\s+|je (veux|voudrais)\s+)?(une?|les?|la|des)\s+/i;

/** A short project name from what was asked for, so the list is readable. Null when there are no words in it. */
export function projectNameFrom(utterance: string): string | null {
  const first = utterance.trim().replace(ASKING, "").replace(EN_DEMANDANT, "").split(/[,.;:!?\n]/)[0].trim().replace(/\s+/g, " ");
  if (!/[\p{L}\p{N}]/u.test(first)) return null;
  const cut = first.length <= MAX ? first : first.slice(0, first.lastIndexOf(" ", MAX) > 0 ? first.lastIndexOf(" ", MAX) : MAX);
  return cut.charAt(0).toUpperCase() + cut.slice(1);
}
