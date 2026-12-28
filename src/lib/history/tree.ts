import { EMPTY_SPEC, type Spec } from "@/lib/spec/types";

export type HistoryNode = {
  id: number;
  parent: number | null;
  lastChild: number | null;
  label: string;
  spec: Spec;
};

export type History = { nodes: readonly HistoryNode[]; current: number };

export const createHistory = (spec: Spec = EMPTY_SPEC): History => ({
  nodes: [{ id: 0, parent: null, lastChild: null, label: "Start", spec }],
  current: 0,
});

export const currentSpec = (history: History): Spec => history.nodes[history.current].spec;

/** Each step keeps a whole screen, so old ones are forgotten before saving would fail. */
export const HISTORY_LIMITS = { nodes: 200, chars: 12_000_000 } as const;

const sizes = new WeakMap<Spec, number>();

function sizeOf(spec: Spec): number {
  const known = sizes.get(spec) ?? JSON.stringify(spec).length;
  sizes.set(spec, known);
  return known;
}

/** Keeps the newest run of steps that fits, always including the last one. */
function trim(history: History): History {
  let start = history.nodes.length - 1;
  let chars = sizeOf(history.nodes[start].spec);
  while (start > 0 && history.nodes.length - start < HISTORY_LIMITS.nodes) {
    chars += sizeOf(history.nodes[start - 1].spec);
    if (chars > HISTORY_LIMITS.chars) break;
    start -= 1;
  }
  if (!start) return history;
  const move = (id: number | null) => (id === null || id < start ? null : id - start);
  const nodes = history.nodes
    .slice(start)
    .map((n) => ({ ...n, id: n.id - start, parent: move(n.parent), lastChild: move(n.lastChild) }));
  return { nodes, current: history.current - start };
}

export function commit(history: History, spec: Spec, label: string): History {
  const id = history.nodes.length;
  const nodes = history.nodes.map((n) => (n.id === history.current ? { ...n, lastChild: id } : n));
  const step = { id, parent: history.current, lastChild: null, label: label.slice(0, 4000), spec };
  return trim({ nodes: [...nodes, step], current: id });
}

export const goto = (history: History, id: number): History =>
  history.nodes[id] ? { ...history, current: id } : history;

export const canUndo = (history: History) => history.nodes[history.current].parent !== null;
export const canRedo = (history: History) => history.nodes[history.current].lastChild !== null;

export const undo = (history: History): History =>
  canUndo(history) ? goto(history, history.nodes[history.current].parent as number) : history;

export const redo = (history: History): History =>
  canRedo(history) ? goto(history, history.nodes[history.current].lastChild as number) : history;
