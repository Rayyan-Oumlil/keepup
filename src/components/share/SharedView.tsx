"use client";

import { useT } from "../i18n/Language";
import { useState } from "react";
import type { Spec } from "@/lib/spec/types";
import { Logo } from "../ui/icons";
import { useScreenFrame } from "../useScreenFrame";

/** What someone with the link sees. It says it is a design, so that nobody takes it for a real site. */
export function SharedView({ name, spec }: { name: string; spec: Spec }) {
  const t = useT();
  const [page, setPage] = useState<string | null>(null);
  const frame = useScreenFrame(spec, page, setPage);
  return (
    <main className="shared">
      <h1 className="sr-only">{name}</h1>
      <iframe ref={frame} title={name} sandbox="allow-scripts" data-testid="preview" />
      <footer className="shared-foot">
        <Logo />
        <span>{t("A design to look at, not a real site.")}</span>
        <a className="btn btn-solid" href="/">{t("Make your own")}</a>
      </footer>
    </main>
  );
}
