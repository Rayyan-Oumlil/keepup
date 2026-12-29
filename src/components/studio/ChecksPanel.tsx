import { useT } from "../i18n/Language";
import type { Report } from "../Preview";
import { checkWords } from "./checkWords";

type Props = {
  /** Null while the checks are still running. */
  report: Report | null;
  onPick: (key: string) => void;
  onFix: () => void;
  onDismiss: () => void;
};

export function ChecksPanel({ report, onPick, onFix, onDismiss }: Props) {
  const t = useT();
  return (
    <section className="checks" data-testid="checks" aria-label={t("Checks")}>
      <h2>{report ? t("Checked at {width}px wide", { width: report.width }) : t("Checking…")}</h2>
      {report?.error && <p style={{ color: "var(--bad)" }}>{t(report.error)}</p>}
      {report && !report.error && !report.issues.length && <p style={{ color: "var(--ok)" }}>{t("No problems found.")}</p>}
      {report?.issues.map((issue) => (
        <button key={issue.id} type="button" className="issue" onClick={() => issue.key && onPick(issue.key)}>
          {t(checkWords(issue))}
        </button>
      ))}
      {report && (
        <div className="form-actions">
          {report.issues.length > 0 && <button type="button" className="btn btn-solid" onClick={onFix}>{t("Fix with AI")}</button>}
          <button type="button" className="btn" onClick={onDismiss}>{t("Close")}</button>
        </div>
      )}
    </section>
  );
}
