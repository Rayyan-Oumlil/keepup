/** Which of the two configured models a request goes to. Safe to import in the browser. */
import type { GenerateRequest } from "@/lib/session/request";
import { isEmptySpec } from "@/lib/spec/types";

export type Tier = "design" | "edit";

/** The design model draws a new screen. Changing one goes to the edit model, where the wait is felt most. */
export function tierFor({ spec, images }: GenerateRequest): Tier {
  return isEmptySpec(spec) || images?.length ? "design" : "edit";
}

/** Either model may rewrite a whole page. */
export const MAX_OUTPUT = 32_000;
