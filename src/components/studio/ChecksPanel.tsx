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
  return (
    <section className="checks" data-testid="checks" aria-label="Checks">
      <h2>{report ? `Checked at ${report.width}px wide` : "Checking…"}</h2>
      {report?.error && <p style={{ color: "var(--bad)" }}>{report.error}</p>}
      {report && !report.error && !report.issues.length && <p style={{ color: "var(--ok)" }}>No problems found.</p>}
      {report?.issues.map((issue) => (
        <button key={issue.id} type="button" className="issue" onClick={() => issue.key && onPick(issue.key)}>
          {checkWords(issue)}
        </button>
      ))}
      {report && (
        <div className="form-actions">
          {report.issues.length > 0 && <button type="button" className="btn btn-solid" onClick={onFix}>Fix with AI</button>}
          <button type="button" className="btn" onClick={onDismiss}>Close</button>
        </div>
      )}
    </section>
  );
}
