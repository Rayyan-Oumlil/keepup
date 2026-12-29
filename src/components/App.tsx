"use client";

import { useT } from "./i18n/Language";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Project } from "@/lib/server/projects";
import type { PublicSettings } from "@/lib/server/settings";
import { isPublicSite } from "@/lib/publicSite";
import { SIGN_UP_EVENT, type AccountPrompt } from "@/lib/signUpPrompt";
import { projectNameFrom } from "@/lib/session/projectName";
import { AuthDialog } from "./account/AuthDialog";
import { linkProblem } from "./account/linkProblem";
import { PasswordDialog } from "./account/PasswordDialog";
import { useAccount } from "./account/useAccount";
import { deleteJson, getJson, postJson, putJson } from "./api";
import { Home } from "./home/Home";
import { SettingsDialog } from "./SettingsDialog";
import { Studio, type Start } from "./studio/Studio";
import { flushSaves } from "./useAutosave";

type Props = { initialSettings: PublicSettings | null; problem: string | null; initialId: string | null };
type Open = { project: Project; start?: Start };

const createProject = async (name: string) => (await postJson<{ project: Project }>("/api/projects", { name })).project;
const loadProject = async (id: string) => {
  if (!(await flushSaves(id))) {
    throw new Error("The last change to that screen is not saved yet. Check that Keepup is still running, then try again.");
  }
  return (await getJson<{ project: Project }>(`/api/projects/${encodeURIComponent(id)}`)).project;
};
const idInAddress = () => new URLSearchParams(window.location.search).get("p");
const address = (id: string | null) => (id ? `/?p=${encodeURIComponent(id)}` : "/");

/** Which screen is open. The address holds it, so reload and Back work. */
function useRoute(initialId: string | null, onError: (message: string) => void) {
  const [open, setOpen] = useState<Open | null>(null);
  const [loading, setLoading] = useState(Boolean(initialId));
  /** Only the latest navigation may change the page. */
  const latest = useRef(0);

  const load = useCallback(
    (id: string | null) => {
      const turn = ++latest.current;
      if (!id) {
        setOpen(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      loadProject(id).then(
        (project) => {
          if (turn !== latest.current) return;
          setOpen({ project });
          setLoading(false);
        },
        (error: Error) => {
          if (turn !== latest.current) return;
          window.history.replaceState(null, "", "/");
          setOpen(null);
          setLoading(false);
          onError(error.message);
        },
      );
    },
    [onError],
  );

  useEffect(() => {
    if (initialId) load(initialId);
    const back = () => load(idInAddress());
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [initialId, load]);

  const show = useCallback((next: Open | null) => {
    latest.current += 1;
    window.history.pushState(null, "", address(next?.project.id ?? null));
    window.scrollTo(0, 0);
    setOpen(next);
    setLoading(false);
  }, []);
  const visit = useCallback(
    (id: string) => {
      window.history.pushState(null, "", address(id));
      window.scrollTo(0, 0);
      load(id);
    },
    [load],
  );
  const rename = useCallback((id: string, name: string) => {
    setOpen((now) => (now?.project.id === id ? { ...now, project: { ...now.project, name } } : now));
  }, []);

  return { open, loading, show, visit, rename };
}

export function App({ initialSettings, problem, initialId }: Props) {
  const t = useT();
  const [settings, setSettings] = useState(initialSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [error, setError] = useState(problem);
  const [busy, setBusy] = useState(false);
  /** What was asked for before a model was chosen. */
  const waiting = useRef<{ name: string; start: Start } | null>(null);
  const creating = useRef(false);
  const { open, loading, show, visit, rename } = useRoute(initialId, setError);
  const run = useCallback((task: () => Promise<void>) => void task().catch((e: Error) => setError(e.message)), []);
  const { account, signOut, recovering, recovered } = useAccount();
  const [prompt, setPrompt] = useState<AccountPrompt | null>(null);

  const begin = (name: string, start: Start) => {
    if (creating.current) return;
    creating.current = true;
    setBusy(true);
    run(async () => {
      try {
        show({ project: await createProject(name), start });
        setError(null);
      } finally {
        creating.current = false;
        setBusy(false);
      }
    });
  };
  const create = (name: string, start: Start) => {
    // Pasted markup needs no model.
    if (isPublicSite() || settings || "spec" in start) return begin(name, start);
    waiting.current = { name, start };
    setSettingsOpen(true);
  };

  const saved = (next: PublicSettings) => {
    setSettings(next);
    setSettingsOpen(false);
    setError(null);
    const asked = waiting.current;
    waiting.current = null;
    if (asked) begin(asked.name, asked.start);
  };

  useEffect(() => {
    const ask = (event: Event) => setPrompt((event as CustomEvent<AccountPrompt>).detail);
    window.addEventListener(SIGN_UP_EVENT, ask);
    return () => window.removeEventListener(SIGN_UP_EVENT, ask);
  }, []);

  // An email link that expired or was already used comes back with the reason in the address.
  useEffect(() => {
    const reason = linkProblem(window.location.hash);
    if (!reason) return;
    window.history.replaceState(null, "", window.location.pathname);
    setError(reason);
  }, []);

  const signedIn = () => {
    setPrompt(null);
    setError(null);
  };
  const leave = () =>
    run(async () => {
      await signOut();
      show(null);
    });

  return (
    <>
      {error && (
        <p role="alert" className="banner">
          <span>{t(error)}</span>
          <button type="button" className="btn" onClick={() => setError(null)}>{t("Dismiss")}</button>
        </p>
      )}
      {open ? (
        <Studio
          key={open.project.id}
          project={open.project}
          start={open.start}
          settings={settings}
          onOpenSettings={() => setSettingsOpen(true)}
          onHome={() => show(null)}
          onRename={(name) =>
            run(async () => {
              await putJson(`/api/projects/${open.project.id}`, { name });
              rename(open.project.id, name);
            })
          }
          onDelete={() =>
            run(async () => {
              await deleteJson(`/api/projects/${open.project.id}`);
              show(null);
            })
          }
        />
      ) : loading ? (
        <p role="status" style={{ padding: 24 }}>{t("Opening…")}</p>
      ) : (
        <Home
          settings={settings}
          busy={busy}
          onCreate={(text, images, versions) => create(projectNameFrom(text) ?? t("Untitled"), { text, images, versions })}
          onImport={(spec) => create(t("Imported screen"), { spec })}
          onOpen={visit}
          onOpenSettings={() => setSettingsOpen(true)}
          onError={setError}
          account={account}
          onSignIn={() => setPrompt({ mode: "up" })}
          onSignOut={leave}
        />
      )}
      {prompt && <AuthDialog prompt={prompt} onClose={() => setPrompt(null)} onSignedIn={signedIn} />}
      {recovering && <PasswordDialog onClose={recovered} onSaved={recovered} />}
      {settingsOpen && (
        <SettingsDialog settings={settings} onClose={() => ((waiting.current = null), setSettingsOpen(false))} onSaved={saved} />
      )}
    </>
  );
}
