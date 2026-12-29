"use client";

import { useT } from "../i18n/Language";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { canRedo, canUndo, currentSpec } from "@/lib/history/tree";
import type { Project } from "@/lib/server/projects";
import type { PublicSettings } from "@/lib/server/settings";
import { pinsOf } from "@/lib/session/controller";
import type { ReferenceImage } from "@/lib/session/request";
import { pagesOf, pageView, shownPage } from "@/lib/spec/pages";
import { isPublicSite } from "@/lib/publicSite";
import { isEmptySpec, type Spec } from "@/lib/spec/types";
import type { DraftEvent } from "@/lib/voice/draft";
import { ExportMenu } from "../ExportMenu";
import { ShareDialog } from "../share/ShareDialog";
import { ImportDialog } from "../ImportDialog";
import { modelLabel } from "../modelLabel";
import { Preview, type Report, type Viewport } from "../Preview";
import { StyleMenu } from "../StyleMenu";
import { Splitter } from "../ui/Splitter";
import { usePaneSize } from "../usePaneSize";
import { RAIL, railWidth } from "@/lib/studio/sizes";
import { useAutosave } from "../useAutosave";
import { useSession } from "../useSession";
import { useSpeech } from "../useSpeech";
import { ChecksPanel } from "./ChecksPanel";
import { chipsFor } from "./chips";
import { CodeView } from "./CodeView";
import { describeElement } from "./describe";
import { Dock } from "./Dock";
import { EmptyState } from "./EmptyState";
import { PageTabs } from "./PageTabs";
import { usePage } from "./usePage";
import { HistoryRail } from "./HistoryRail";
import { TopBar, type Tab } from "./TopBar";
import { useVersions } from "./useVersions";
import { VersionPicker } from "./VersionPicker";
import { useStudioKeys } from "./useStudioKeys";

/** What a new screen starts from: a sentence, or markup the user pasted. */
export type Start = { text: string; images?: ReferenceImage[]; versions?: boolean } | { spec: Spec };

type Message = { kind: "info" | "error"; text: string };
type Props = {
  project: Project;
  settings: PublicSettings | null;
  start?: Start;
  onHome: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onOpenSettings: () => void;
};

/** The space left of the history, matching `.studio-body` in the styles. */
const RAIL_PADDING = 14;

const CONFLICT: Message = { kind: "error", text: "This project was changed in another window. Reload to get the latest version; edits made here are not being saved." };

export function Studio({ project, settings, start, onHome, onRename, onDelete, onOpenSettings }: Props) {
  const t = useT();
  const { session, state } = useSession(project.history);
  const { versions, draw, again, pick, stop } = useVersions(session, t);
  const saveState = useAutosave(project, session);
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [tab, setTab] = useState<Tab>("preview");
  const [custom, setCustom] = usePaneSize("screen");
  const [chosenRail, setRail] = usePaneSize("history");
  const rail = chosenRail === null ? null : railWidth(chosenRail);
  const body = useRef<HTMLDivElement>(null);
  const [trying, setTrying] = useState(false);
  const [pinMode, setPinMode] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [importing, setImporting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [checkRun, setCheckRun] = useState(0);
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const started = useRef(false);
  const committed = currentSpec(state.history);
  const spec = state.preview ?? committed;
  const { page, setPage } = usePage(spec, session);
  const pins = pinsOf(state).filter((key) => spec.elements[key]);

  const submit = useCallback(
    (text: string, images?: ReferenceImage[]) => {
      setMessage(null);
      setReport(null);
      void session.submit(text, images);
    },
    [session],
  );
  const onError = useCallback((text: string) => setMessage({ kind: "error", text }), []);
  const onDone = useCallback((text: string) => setMessage({ kind: "info", text }), []);
  const onSpeech = useCallback(
    (event: DraftEvent) => {
      setMessage(null);
      session.speech(event);
    },
    [session],
  );
  const speech = useSpeech(onSpeech, onError);
  const onEscape = useCallback(() => (setTrying(false), setPinMode(false)), []);
  const onKey = useStudioKeys(session, onEscape);

  // A phone has no room for a desktop-width preview.
  useEffect(() => {
    if (window.matchMedia("(max-width: 800px)").matches) setViewport("mobile");
  }, []);

  // Runs what the home page asked for, once. Deferred so a repeated effect cannot run it twice.
  useEffect(() => {
    if (!start || started.current) return;
    const timer = setTimeout(() => {
      started.current = true;
      if ("spec" in start) session.apply(start.spec, t("Imported HTML"));
      else if (start.versions) draw(start);
      else submit(start.text, start.images);
    });
    return () => clearTimeout(timer);
  }, [start, session, submit, draw, t]);

  const runCheck = () => {
    session.select(null);
    setTab("preview");
    setReport(null);
    setChecking(true);
    setCheckRun((n) => n + 1);
  };
  const fix = () => {
    if (!report) return;
    session.select(null);
    const problems = report.issues.map((i) => i.help).join("; ");
    submit(t("Fix these problems across the page without changing its content or look otherwise (checked at {width}px wide): {problems}", { width: report.width, problems }));
  };

  const notice = saveState === "conflict" ? CONFLICT : (message ?? state.notice);
  const retry = !message && state.notice?.kind === "error" && !state.working ? state.retry : null;

  return (
    <div className="studio">
      <TopBar
        name={project.name}
        saveState={saveState}
        onHome={onHome}
        onRename={onRename}
        onDelete={onDelete}
        canUndo={canUndo(state.history)}
        canRedo={canRedo(state.history)}
        onUndo={() => session.undo()}
        onRedo={() => session.redo()}
        viewport={custom === null ? viewport : null}
        onViewport={(next) => (setViewport(next), setCustom(null))}
        tab={tab}
        onTab={setTab}
        trying={trying}
        onTry={() => (setTrying(!trying), setTab("preview"), session.select(null))}
        canCheck={!isEmptySpec(committed) && !state.working}
        onCheck={runCheck}
        model={t(modelLabel(settings))}
        onOpenSettings={onOpenSettings}
      >
        <StyleMenu spec={committed} onApply={session.apply} />
        {isPublicSite() && (
          <button type="button" className="btn" disabled={isEmptySpec(committed)} onClick={() => setSharing(true)}>{t("Share")}</button>
        )}
        <ExportMenu
          spec={committed}
          name={project.name}
          projectId={project.id}
          selected={state.selected}
          folder={settings?.exportDir}
          onDone={onDone}
          onError={onError}
          onImport={() => setImporting(true)}
        />
      </TopBar>
      <div ref={body} className="studio-body" data-history={rail === 0 ? "hidden" : "shown"} style={rail ? ({ "--rail": `${rail}px` } as CSSProperties) : undefined}>
        <HistoryRail history={state.history} lastTurn={state.lastTurn} onGoto={(id) => (setReport(null), session.goto(id))} />
        <main className="stage">
          <h1 className="sr-only">{project.name}</h1>
          <Splitter
            label={t("History width")}
            value={rail ?? RAIL.normal}
            className="splitter-rail"
            onDrag={(clientX) => setRail(railWidth(clientX - (body.current?.getBoundingClientRect().left ?? 0) - RAIL_PADDING))}
            onStep={(pixels) => setRail(railWidth(rail === 0 && pixels > 0 ? RAIL.min : (rail ?? RAIL.normal) + pixels))}
            onReset={() => setRail(null)}
          />
          {versions ? (
            <VersionPicker versions={versions} onPick={pick} onStop={stop} onAgain={again} />
          ) : (
            <>
              <PageTabs pages={pagesOf(spec)} shown={shownPage(spec, page)?.id ?? null} onPage={setPage} />
              <div className="canvas">
                <Preview
                  spec={spec}
                  page={page}
                  onPage={setPage}
                  viewport={viewport}
                  custom={custom}
                  onWidth={setCustom}
                  selected={state.selected}
                  pins={pins}
                  interactive={trying}
                  draft={state.drafting}
                  working={state.working}
                  follow={state.working && !isEmptySpec(committed)}
                  checkRun={checkRun}
                  onSelect={(key, add) => session.select(key, add || pinMode || speech.listening)}
                  onHover={session.hover}
                  onKey={onKey}
                  onReport={(next) => (setChecking(false), setReport(next))}
                  empty={<EmptyState working={state.working} />}
                  covered={tab === "code"}
                />
                {tab === "code" && <CodeView spec={pageView(spec, page)} selected={state.selected} onDone={onDone} onError={onError} />}
                {(checking || report) && (
                  <ChecksPanel report={report} onPick={(key) => session.select(key)} onFix={fix} onDismiss={() => setReport(null)} />
                )}
              </div>
              <Dock
                notice={notice}
                onRetry={retry ? () => submit(retry.text, retry.images) : null}
                chips={state.working || speech.listening ? [] : chipsFor({ spec: committed, picked: pins, submit, apply: session.apply, t })}
                targets={pins.map((key) => ({ key, label: describeElement(spec, key, t) ?? key }))}
                onUnpin={(key) => session.select(key, true)}
                pinMode={isEmptySpec(spec) || state.working ? null : pinMode}
                empty={isEmptySpec(spec)}
                onPinMode={() => setPinMode(!pinMode)}
                working={state.working}
                left={state.left}
                onStop={session.stop}
                queued={state.queued}
                onUnqueue={session.unqueue}
                returned={state.returned}
                onSubmit={submit}
                speech={speech}
                onError={onError}
              />
            </>
          )}
        </main>
      </div>
      {sharing && <ShareDialog projectId={project.id} name={project.name} spec={committed} onClose={() => setSharing(false)} />}
      {importing && (
        <ImportDialog base={committed} onClose={() => setImporting(false)} onImport={(next) => (session.apply(next, t("Imported HTML")), setImporting(false))} />
      )}
    </div>
  );
}
