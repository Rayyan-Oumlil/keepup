"use client";

import { useT } from "../i18n/Language";
import { useState } from "react";
import type { ShareRef } from "@/lib/server/shares";
import type { Spec } from "@/lib/spec/types";
import { deleteJson, postJson } from "../api";
import { Dialog } from "../ui/Dialog";

type Props = { projectId: string; name: string; spec: Spec; onClose: () => void };

const slot = (projectId: string) => `keepup:share:${projectId}`;
const kept = (projectId: string): ShareRef | null => JSON.parse(window.localStorage.getItem(slot(projectId)) ?? "null");

export function ShareDialog({ projectId, name, spec, onClose }: Props) {
  const t = useT();
  const [share, setShare] = useState(() => kept(projectId));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  const link = share && `${window.location.origin}/s/${share.id}`;

  const run = async (task: () => Promise<string>) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage({ kind: "info", text: await task() });
    } catch (error) {
      setMessage({ kind: "error", text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    run(async () => {
      const { share: saved } = await postJson<{ share: ShareRef }>("/api/share", { name, spec, share: share ?? undefined });
      window.localStorage.setItem(slot(projectId), JSON.stringify(saved));
      setShare(saved);
      return share ? t("The link now shows this version.") : t("Your link is ready.");
    });
  const copy = () =>
    run(async () => {
      await navigator.clipboard.writeText(link!);
      return t("Link copied.");
    });
  const remove = () =>
    run(async () => {
      await deleteJson("/api/share", share);
      window.localStorage.removeItem(slot(projectId));
      setShare(null);
      return t("The link no longer works.");
    });

  return (
    <Dialog title={t("Share this screen")} onClose={onClose}>
      <div className="form">
        <p className="hint">{t("Anyone with the link can look at the screen. They cannot change it, and they do not see your history.")}</p>
        {link ? (
          <>
            <div className="share-link">
              <input className="field" readOnly aria-label={t("Link")} value={link} onFocus={(e) => e.target.select()} />
              <button type="button" className="btn btn-solid" onClick={copy}>{t("Copy")}</button>
            </div>
            <p className="hint">{t("The link keeps showing the version you shared. Update it to show your latest changes.")}</p>
            <div className="share-actions">
              <button type="button" className="btn" disabled={busy} onClick={save}>{t("Update the link")}</button>
              <button type="button" className="btn" disabled={busy} onClick={remove}>{t("Stop sharing")}</button>
            </div>
          </>
        ) : (
          <button type="button" className="btn btn-solid" disabled={busy} onClick={save}>{busy ? t("Creating…") : t("Create a link")}</button>
        )}
        <p role="status" className="versions-note" data-kind={message?.kind}>{message && t(message.text)}</p>
      </div>
    </Dialog>
  );
}
