"use client";

import { LanguageButton, useT } from "../i18n/Language";
import { isPublicSite } from "@/lib/publicSite";
import { useState } from "react";
import type { PublicSettings } from "@/lib/server/settings";
import type { ReferenceImage } from "@/lib/session/request";
import { EMPTY_SPEC, type Spec } from "@/lib/spec/types";
import { ImportDialog } from "../ImportDialog";
import type { Account } from "../account/useAccount";
import type { AccountPrompt } from "@/lib/signUpPrompt";
import { modelLabel } from "../modelLabel";
import { Logo } from "../ui/icons";
import { Demo } from "./Demo";
import { EXAMPLES, SURPRISES } from "./examples";
import { Gallery } from "./Gallery";
import { HowItWorks } from "./HowItWorks";
import { Mini } from "./Minis";
import { PromptBox } from "./PromptBox";
import { Recent } from "./Recent";

const RUNS_ON: Record<string, string> = {
  "claude-code": "Runs on this computer with your own Claude plan.",
  demo: "Demo model: replies are scripted. Choose a real model to design your own screens.",
};

type Props = {
  settings: PublicSettings | null;
  busy: boolean;
  onCreate: (text: string, images?: ReferenceImage[], versions?: boolean) => void;
  onImport: (spec: Spec) => void;
  onOpen: (id: string) => void;
  onOpenSettings: () => void;
  onError: (message: string) => void;
  account: Account | null;
  onAccount: (mode: AccountPrompt["mode"]) => void;
  onSignOut: () => void;
};

export function Home({ settings, busy, onCreate, onImport, onOpen, onOpenSettings, onError, account, onAccount, onSignOut }: Props) {
  const t = useT();
  const [importing, setImporting] = useState(false);
  const surprise = () => onCreate(t(SURPRISES[Math.floor(Math.random() * SURPRISES.length)]));
  const local = settings ? t(RUNS_ON[settings.provider] ?? "Runs on this computer with your own API key.") : t("Choose a model to start.");
  const hosted = account ? t("Signed in as {email}.", { email: account.email }) : t("Try it free, no account needed.");
  const fine = isPublicSite() ? hosted : local;

  return (
    <div className="home">
      <header className="home-nav">
        <Logo />
        <span className="spacer" />
        <a className="home-link" href="#how">{t("How it works")}</a>
        <LanguageButton />
        {isPublicSite() && !account && (
          <button type="button" className="btn" onClick={() => onAccount("in")}>{t("Sign in")}</button>
        )}
        {account && (
          <>
            <a className="btn" href="#screens" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}>{t("My screens")}</a>
            <button type="button" className="btn" onClick={onSignOut}>{t("Sign out")}</button>
          </>
        )}
        {!isPublicSite() && (
          <button type="button" className="btn" data-testid="model" onClick={onOpenSettings} title={t("Settings")}>{t(modelLabel(settings))}</button>
        )}
      </header>
      <main>
        <section className="hero">
          {EXAMPLES.map((example, i) => (
            <button key={example.kind} type="button" className={`float float-${i + 1}`} onClick={() => onCreate(t(example.prompt))}>
              <Mini kind={example.kind} />
              <b>{t(example.title)}</b>
              <small>{t("Try this one")}</small>
            </button>
          ))}
          <h1 className="display">{t("Say it.")} <span>{t("Watch it build.")}</span></h1>
          <p className="hero-sub">{t("Talk or type. The screen draws itself as the reply arrives, then you click any part and say what to change. Take the React code when you are done.")}</p>
          <PromptBox busy={busy} onCreate={onCreate} onError={onError} />
          <div className="chips">
            {EXAMPLES.map((example) => (
              <button key={example.kind} type="button" className="btn" onClick={() => onCreate(t(example.prompt))}>{t(example.chip)}</button>
            ))}
            <button type="button" className="btn" onClick={surprise}>{t("Surprise me")}</button>
          </div>
          <p className="fine">
            {fine} <button type="button" className="link" onClick={() => setImporting(true)}>{t("Start from your own HTML")}</button>
          </p>
        </section>
        <div id="screens">
          <Recent
            key={account?.id}
            hint={isPublicSite() && !account ? <>{t("Kept in this browser.")} <button type="button" className="link" onClick={() => onAccount("up")}>{t("Create a free account")}</button> {t("to open them anywhere.")}</> : null}
            onOpen={onOpen}
            onError={onError}
          />
        </div>
        <Demo />
        <Gallery onPick={onCreate} />
        <HowItWorks />
        <section className="section">
          <h2 className="display">{t("What would you say first?")}</h2>
          <button type="button" className="btn btn-solid" style={{ minHeight: 56, padding: "0 36px" }} onClick={() => document.getElementById("ask")?.focus()}>
            {t("Try it now")}
          </button>
        </section>
      </main>
      <footer className="home-foot">
        <Logo />
        <span>{isPublicSite() ? t("Say it. Watch it build.") : t("Screens are saved on this computer.")}</span>
      </footer>
      {importing && <ImportDialog base={EMPTY_SPEC} onClose={() => setImporting(false)} onImport={(spec) => (setImporting(false), onImport(spec))} />}
    </div>
  );
}
