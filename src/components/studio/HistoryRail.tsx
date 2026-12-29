import { useT } from "../i18n/Language";
import { isPublicSite } from "@/lib/publicSite";
import type { History, HistoryNode } from "@/lib/history/tree";
import type { TurnStats } from "@/lib/session/controller";
import { isEmptySpec, rootProps } from "@/lib/spec/types";
import { themeVariables } from "@/lib/theme/css";

/** Only a branch adds indentation; a straight line stays flat. */
function depthOf(history: History, id: number): number {
  let depth = 0;
  let node = history.nodes[id];
  while (node.parent !== null) {
    const parent = history.nodes[node.parent];
    if (history.nodes.find((n) => n.parent === parent.id)?.id !== node.id) depth += 1;
    node = parent;
  }
  return depth;
}

/** Three strokes in the screen's own colours, so a change of look shows in the list. */
function Glyph({ node }: { node: HistoryNode }) {
  if (isEmptySpec(node.spec)) return <span className="take-art take-blank" aria-hidden="true" />;
  const vars = themeVariables(rootProps(node.spec));
  return (
    <span className="take-art" aria-hidden="true" style={{ background: vars["--background"] }}>
      <i style={{ width: "80%", background: vars["--foreground"] }} />
      <i style={{ width: "55%", background: vars["--muted-foreground"] }} />
      <i style={{ width: "40%", background: vars["--primary"] }} />
    </span>
  );
}

const seconds = (value: number | null) => (value === null ? "n/a" : `${(value / 1000).toFixed(1)} s`);

type Props = { history: History; lastTurn: TurnStats | null; onGoto: (id: number) => void };

export function HistoryRail({ history, lastTurn, onGoto }: Props) {
  const t = useT();
  return (
    <aside className="rail" aria-label={t("History")}>
      <h2><span>{t("History")}</span><span>{history.nodes.length - 1}</span></h2>
      <ol className="takes" data-testid="history">
        {[...history.nodes].reverse().map((node) => ({ ...node, label: node.parent === null ? t(node.label) : node.label })).map((node) => (
          <li key={node.id} style={{ paddingLeft: Math.min(depthOf(history, node.id), 4) * 12 }}>
            <button type="button" className="take" aria-pressed={node.id === history.current} title={node.label} onClick={() => onGoto(node.id)}>
              <Glyph node={node} />
              <span className="take-label">{node.label}</span>
            </button>
          </li>
        ))}
      </ol>
      <dl className="stats" data-testid="stats">
        {lastTurn && !isPublicSite() && (
          <>
            <dt>{t("Handled by")}</dt><dd>{lastTurn.model ?? t("model")}</dd>
            <dt>{t("First change")}</dt><dd>{seconds(lastTurn.firstPatchMs)}</dd>
            <dt>{t("Total")}</dt><dd>{seconds(lastTurn.totalMs)}</dd>
          </>
        )}
      </dl>
    </aside>
  );
}
