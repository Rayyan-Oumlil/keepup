"use client";

import { isPublicSite } from "@/lib/publicSite";
import { useState } from "react";
import type { PublicSettings } from "@/lib/server/settings";
import type { ReferenceImage } from "@/lib/session/request";
import { EMPTY_SPEC, type Spec } from "@/lib/spec/types";
import { ImportDialog } from "../ImportDialog";
import type { Account } from "../account/useAccount";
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
  onSignIn: () => void;
  onSignOut: () => void;
};

export function Home({ settings, busy, onCreate, onImport, onOpen, onOpenSettings, onError, account, onSignIn, onSignOut }: Props) {
  const [importing, setImporting] = useState(false);
  const surprise = () => onCreate(SURPRISES[Math.floor(Math.random() * SURPRISES.length)]);
  const local = settings ? (RUNS_ON[settings.provider] ?? "Runs on this computer with your own API key.") : "Choose a model to start.";
  const hosted = account ? `Signed in as ${account.email}.` : "Try it free, no account needed.";
  const fine = isPublicSite() ? hosted : local;

  return (
    <div className="home">
      <header className="home-nav">
        <Logo />
        <span className="spacer" />
        <a className="home-link" href="#how">How it works</a>
        {isPublicSite() && !account && (
          <button type="button" className="btn" onClick={onSignIn}>Sign in</button>
        )}
        {account && (
          <>
            <a className="btn" href="#screens" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}>My screens</a>
            <button type="button" className="btn" onClick={onSignOut}>Sign out</button>
          </>
        )}
        {!isPublicSite() && (
          <button type="button" className="btn" data-testid="model" onClick={onOpenSettings} title="Settings">{modelLabel(settings)}</button>
        )}
      </header>
      <main>
        <section className="hero">
          {EXAMPLES.map((example, i) => (
            <button key={example.kind} type="button" className={`float float-${i + 1}`} onClick={() => onCreate(example.prompt)}>
              <Mini kind={example.kind} />
              <b>{example.title}</b>
              <small>Try this one</small>
            </button>
          ))}
          <h1 className="display">Say it. <span>Watch it build.</span></h1>
          <p className="hero-sub">Talk or type. The screen draws itself as the reply arrives, then you click any part and say what to change. Take the React code when you are done.</p>
          <PromptBox busy={busy} onCreate={onCreate} onError={onError} />
          <div className="chips">
            {EXAMPLES.map((example) => (
              <button key={example.kind} type="button" className="btn" onClick={() => onCreate(example.prompt)}>{example.chip}</button>
            ))}
            <button type="button" className="btn" onClick={surprise}>Surprise me</button>
          </div>
          <p className="fine">
            {fine} <button type="button" className="link" onClick={() => setImporting(true)}>Start from your own HTML</button>
          </p>
        </section>
        <div id="screens">
          <Recent
            key={account?.id}
            hint={isPublicSite() && !account ? <>Kept in this browser. <button type="button" className="link" onClick={onSignIn}>Create a free account</button> to open them anywhere.</> : null}
            onOpen={onOpen}
            onError={onError}
          />
        </div>
        <Demo />
        <Gallery onPick={onCreate} />
        <HowItWorks />
        <section className="section">
          <h2 className="display">What would you say first?</h2>
          <button type="button" className="btn btn-solid" style={{ minHeight: 56, padding: "0 36px" }} onClick={() => document.getElementById("ask")?.focus()}>
            Try it now
          </button>
        </section>
      </main>
      <footer className="home-foot">
        <Logo />
        <span>{isPublicSite() ? "Say it. Watch it build." : "Screens are saved on this computer."}</span>
      </footer>
      {importing && <ImportDialog base={EMPTY_SPEC} onClose={() => setImporting(false)} onImport={(spec) => (setImporting(false), onImport(spec))} />}
    </div>
  );
}
