import { useT } from "../i18n/Language";
import type { Version } from "@/lib/session/versions";
import { isEmptySpec } from "@/lib/spec/types";
import { Thumbnail } from "../home/Thumbnail";
import { Wave } from "../ui/icons";

type Props = { versions: Version[]; onPick: (index: number) => void; onStop: () => void; onAgain: () => void };

export function VersionPicker({ versions, onPick, onStop, onAgain }: Props) {
  const t = useT();
  const working = versions.some((version) => version.working);
  const failed = versions.every((version) => version.error);
  return (
    <section className="versions" aria-labelledby="versions-title">
      <div className="versions-head">
        <h2 id="versions-title" className="display">{working ? t("Drawing three versions…") : failed ? t("No version could be drawn") : t("Pick the one you like")}</h2>
        {working && <button type="button" className="btn" onClick={onStop}>{t("Stop")}</button>}
        {failed && <button type="button" className="btn" onClick={onAgain}>{t("Try again")}</button>}
      </div>
      <div className="versions-grid">
        {versions.map(({ spec, working: drawing, error }, i) => (
          <article key={i} className="card" data-testid="version" aria-label={t("Version {number}", { number: i + 1 })}>
            <Thumbnail spec={spec} title={t("Picture of version {number}", { number: i + 1 })} />
            {error ? (
              <p className="versions-note" data-kind="error">{t(error)}</p>
            ) : (
              <button type="button" className="btn btn-solid" disabled={drawing || isEmptySpec(spec)} onClick={() => onPick(i)}>
                {drawing ? <><Wave /> {t("Drawing…")}</> : t("Use this one")}
              </button>
            )}
          </article>
        ))}
      </div>
      {!working && !failed && <p className="versions-note">{t("The other versions stay in the history.")}</p>}
    </section>
  );
}
