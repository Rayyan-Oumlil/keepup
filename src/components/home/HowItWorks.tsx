import { useT } from "../i18n/Language";
import type { ReactNode } from "react";
import { Wave } from "../ui/icons";

function Step({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <article className="step">
      <div className="step-art" aria-hidden="true">{children}</div>
      <h3 className="display">{title}</h3>
      <p>{body}</p>
    </article>
  );
}

export function HowItWorks() {
  const t = useT();
  return (
    <section id="how" className="section" aria-labelledby="how-title">
      <h2 id="how-title" className="display">{t("Talk to it like a person next to you")}</h2>
      <div className="grid steps">
        <Step title={t("Say it.").replace(/\.$/, "")} body={t("Say or type one sentence. Parts appear one by one as the reply arrives, and you can stop at any moment.")}>
          <Wave />
          <q>{t("A dashboard for my shop")}</q>
        </Step>
        <Step title={t("Point at it")} body={t("Click a part and say what to change. Shift+click up to five and change them in one sentence. Nothing else moves.")}>
          <span className="demo-target" data-pinned="true" style={{ padding: "6px 14px", background: "#fff", color: "#1a1a17", fontWeight: 700, fontSize: 20 }}>
            {t("Focus, one block.")}<span className="pin-dot">1</span>
          </span>
          <q>{t("Make this bigger")}</q>
        </Step>
        <Step title={t("Take it")} body={t("Copy React and Tailwind into your code, or download a Vite project that builds.")}>
          <pre>{`export default function Screen() {\n  return (\n    <h1 className="text-5xl">\n      Focus, one block.\n    </h1>\n  );\n}`}</pre>
        </Step>
      </div>
    </section>
  );
}
