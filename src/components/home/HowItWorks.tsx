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
  return (
    <section id="how" className="section" aria-labelledby="how-title">
      <h2 id="how-title" className="display">Talk to it like a person next to you</h2>
      <div className="grid steps">
        <Step title="Say it" body="Say or type one sentence. Parts appear one by one as the reply arrives, and you can stop at any moment.">
          <Wave />
          <q>A dashboard for my shop</q>
        </Step>
        <Step title="Point at it" body="Click a part and say what to change. Shift+click up to five and change them in one sentence. Nothing else moves.">
          <span className="demo-target" data-pinned="true" style={{ padding: "6px 14px", background: "#fff", color: "#1a1a17", fontWeight: 700, fontSize: 20 }}>
            Focus, one block.<span className="pin-dot">1</span>
          </span>
          <q>Make this bigger</q>
        </Step>
        <Step title="Take it" body="Copy React and Tailwind into your code, or download a Vite project that builds.">
          <pre>{`export default function Screen() {\n  return (\n    <h1 className="text-5xl">\n      Focus, one block.\n    </h1>\n  );\n}`}</pre>
        </Step>
      </div>
    </section>
  );
}
