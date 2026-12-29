import { useT } from "../i18n/Language";
import { EXAMPLES } from "./examples";
import { Mini } from "./Minis";

export function Gallery({ onPick }: { onPick: (prompt: string) => void }) {
  const t = useT();
  return (
    <section className="section" aria-labelledby="gallery-title">
      <h2 id="gallery-title" className="display">{t("One sentence each")}</h2>
      <div className="grid">
        {EXAMPLES.map((example) => (
          <button key={example.kind} type="button" className="card" onClick={() => onPick(t(example.prompt))}>
            <Mini kind={example.kind} />
            <span className="quote">“{t(example.prompt)}”</span>
          </button>
        ))}
      </div>
    </section>
  );
}
