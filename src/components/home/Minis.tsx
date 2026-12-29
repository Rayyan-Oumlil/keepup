/** Miniature finished screens with real words, used as examples. */
import { useT } from "../i18n/Language";
import type { CSSProperties, ReactNode } from "react";

export type MiniKind = "landing" | "dashboard" | "pricing" | "signin";

const size = (value: number, extra: CSSProperties = {}): CSSProperties => ({ fontSize: `${value}cqw`, ...extra });
const Btn = ({ colour, wide, children }: { colour: string; wide?: boolean; children: ReactNode }) => (
  <i className="mini-btn" style={{ background: colour, ...(wide ? { alignSelf: "stretch", textAlign: "center" } : {}) }}>{children}</i>
);
const stack = (gap: number, extra: CSSProperties = {}): CSSProperties => ({ display: "flex", flexDirection: "column", gap: `${gap}cqw`, ...extra });
const between: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center" };

function Landing() {
  const t = useT();
  return (
    <>
      <span style={between}><b style={size(4.4)}>Lumen</b><i style={size(2.8, { color: "#5c5c54" })}>{t("Features")}&nbsp;&nbsp;{t("Pricing")}</i></span>
      <span style={{ display: "flex", gap: "3cqw", alignItems: "center" }}>
        <span style={stack(2.4, { flex: 1, minWidth: 0 })}>
          <b style={size(7)}>{t("Focus, one block at a time.")}</b>
          <i style={size(2.9, { color: "#5c5c54" })}>{t("Plan your day and see where the hours went.")}</i>
          <Btn colour="#c2410c">{t("Start free")}</Btn>
        </span>
        <svg viewBox="0 0 100 100" style={{ width: "31cqw", height: "31cqw", flex: "none" }} fill="none" strokeLinecap="round">
          <circle cx="50" cy="50" r="40" stroke="#e8e8e2" strokeWidth="9" />
          <path d="M50 10a40 40 0 1 1-36 57" stroke="#c2410c" strokeWidth="9" />
          <path d="M50 30v20l14 9" stroke="#1a1a17" strokeWidth="4" />
        </svg>
      </span>
      <span className="mini-row" style={{ marginTop: "auto" }}>
        {["Plan", "Focus", "Review"].map((name) => (
          <i key={name} style={size(3, { flex: 1, padding: "2.4cqw", borderRadius: "2cqw", background: "#f4f4ef", fontWeight: 600 })}>{t(name)}</i>
        ))}
      </span>
    </>
  );
}

function Dashboard() {
  const t = useT();
  return (
    <>
      <span style={between}><b style={size(4.4)}>Harbor</b><i style={size(2.8, { color: "#a5a59b" })}>{t("This week")}</i></span>
      <span className="mini-row">
        {[["Revenue", "$8,420"], ["Orders", "214"], ["Returning", "38%"]].map(([name, value]) => (
          <span key={name} style={stack(1, { flex: 1, padding: "2.6cqw", borderRadius: "2cqw", background: "#23231f" })}>
            <i style={size(2.6, { color: "#a5a59b" })}>{t(name)}</i><b style={size(6)}>{value}</b>
          </span>
        ))}
      </span>
      <span style={{ display: "flex", gap: "2cqw", alignItems: "flex-end", flex: 1, minHeight: 0, padding: "3cqw 3cqw 0", borderRadius: "2cqw", background: "#1c1c19" }}>
        {[38, 56, 47, 72, 63, 96, 81].map((height) => (
          <span key={height} style={{ flex: 1, height: `${height}%`, borderRadius: "1.4cqw 1.4cqw 0 0", background: "#5ee6c0" }} />
        ))}
      </span>
    </>
  );
}

function Pricing() {
  const t = useT();
  const plans = [["Free", "$0", false], ["Pro", "$8", true], ["Team", "$20", false]] as const;
  return (
    <>
      <b style={size(6.4, { textAlign: "center" })}>{t("Simple pricing")}</b>
      <span className="mini-row" style={{ alignItems: "flex-end", marginTop: "auto" }}>
        {plans.map(([name, price, hot]) => (
          <span key={name} style={stack(2.4, { flex: 1, padding: "3cqw", paddingTop: hot ? "6cqw" : "3cqw", borderRadius: "3cqw", background: hot ? "#c2410c" : "#fff", color: hot ? "#fff" : "#2a1206" })}>
            <i style={size(3, { fontWeight: 600 })}>{t(name)}</i>
            <b style={size(9)}>{price}</b>
            {[90, 70, 80].map((width) => <span key={width} style={{ height: "1.6cqw", width: `${width}%`, borderRadius: "1cqw", background: "currentColor", opacity: 0.25 }} />)}
            <Btn colour={hot ? "#2a1206" : "#c2410c"} wide>{t("Choose")}</Btn>
          </span>
        ))}
      </span>
    </>
  );
}

function SignIn() {
  const t = useT();
  return (
    <span style={stack(2.4, { margin: "auto", width: "62cqw", padding: "5cqw", borderRadius: "3cqw", background: "#fff", boxSizing: "border-box" })}>
      <b style={size(5.6)}>{t("Welcome back")}</b>
      {[["Email", "you@example.com"], ["Password", "••••••••"]].map(([name, value]) => (
        <span key={name} style={stack(1)}>
          <i style={size(2.7, { color: "#4a5878" })}>{t(name)}</i>
          <i style={size(3, { padding: "2cqw 2.4cqw", borderRadius: "2cqw", border: "1px solid #d5def0" })}>{t(value)}</i>
        </span>
      ))}
      <Btn colour="#1d4ed8" wide>{t("Sign in")}</Btn>
    </span>
  );
}

const KINDS: Record<MiniKind, { paper: string; ink: string; Body: () => ReactNode }> = {
  landing: { paper: "#ffffff", ink: "#1a1a17", Body: Landing },
  dashboard: { paper: "#141412", ink: "#f2f2ec", Body: Dashboard },
  pricing: { paper: "#fff6ec", ink: "#2a1206", Body: Pricing },
  signin: { paper: "#e8effd", ink: "#12223f", Body: SignIn },
};

export function Mini({ kind }: { kind: MiniKind }) {
  const { paper, ink, Body } = KINDS[kind];
  return (
    <span className="mini" aria-hidden="true" style={{ background: paper, color: ink }}>
      <span><Body /></span>
    </span>
  );
}
