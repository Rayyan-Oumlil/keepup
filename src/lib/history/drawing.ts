import { isEmptySpec, type Spec } from "@/lib/spec/types";
import { currentSpec, type History } from "./tree";

/** What is on screen, or if that was undone to blank, the latest step that had something. */
export function drawingOf(history: History): Spec | null {
  const current = currentSpec(history);
  if (!isEmptySpec(current)) return current;
  return history.nodes.findLast((node) => !isEmptySpec(node.spec))?.spec ?? null;
}
