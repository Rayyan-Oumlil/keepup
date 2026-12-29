"use client";

import { useLanguage, useT } from "../i18n/Language";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { RecentProject } from "@/lib/server/projects";
import { deleteJson, getJson } from "../api";
import { settleSaves } from "../useAutosave";
import { CloseIcon } from "../ui/icons";
import { DeleteDialog } from "../ui/NameDialog";
import { Thumbnail } from "./Thumbnail";

const SHOWN = 6;

type Props = { /** Where the screens are kept, when that is worth saying. */ hint: ReactNode; onOpen: (id: string) => void; onError: (message: string) => void };

function useRecent(onError: (message: string) => void) {
  const [projects, setProjects] = useState<RecentProject[]>([]);
  const load = useCallback(
    () =>
      // The screen just left may still be on its way to disk.
      settleSaves()
        .then(() => getJson<{ projects: RecentProject[] }>("/api/projects/recent"))
        .then(
        (body) => setProjects(body.projects),
        (error: Error) => onError(`Your saved screens could not be read: ${error.message}`),
      ),
    [onError],
  );
  useEffect(() => void load(), [load]);
  return { projects, reload: load };
}

export function Recent({ hint, onOpen, onError }: Props) {
  const t = useT();
  const when = new Intl.DateTimeFormat(useLanguage(), { month: "short", day: "numeric" });
  const { projects, reload } = useRecent(onError);
  const [all, setAll] = useState(false);
  const [deleting, setDeleting] = useState<RecentProject | null>(null);

  const remove = (id: string) =>
    void deleteJson(`/api/projects/${id}`).then(reload, (error: Error) => onError(error.message));

  if (!projects.length) return null;
  return (
    <section className="section" aria-labelledby="recent-title" style={{ paddingTop: 16, paddingBottom: 64 }}>
      <h2 id="recent-title" className="display">{t("Your screens")}</h2>
      {hint && <p className="fine" style={{ margin: 0 }}>{hint}</p>}
      <div className="grid grid-center">
        {(all ? projects : projects.slice(0, SHOWN)).map((project) => (
          <article key={project.id} className="card" data-testid="recent">
            <div style={{ position: "relative", borderRadius: 12 }}>
              <Thumbnail spec={project.spec} title={t("Picture of {name}", { name: project.name })} />
              <button type="button" className="recent-open" aria-label={t("Open {name}", { name: project.name })} onClick={() => onOpen(project.id)} />
            </div>
            <div className="recent-foot">
              <span>
                <b>{project.name}</b>
                <small>{when.format(new Date(project.updatedAt))} · {t(project.steps === 1 ? "{count} step" : "{count} steps", { count: project.steps })}</small>
              </span>
              <button type="button" className="btn btn-square" aria-label={t("Delete {name}", { name: project.name })} onClick={() => setDeleting(project)}>
                <CloseIcon />
              </button>
            </div>
          </article>
        ))}
      </div>
      {projects.length > SHOWN && (
        <button type="button" className="btn" onClick={() => setAll(!all)}>{all ? t("Show fewer") : t("Show all {count}", { count: projects.length })}</button>
      )}
      {deleting && <DeleteDialog name={deleting.name} onDelete={() => remove(deleting.id)} onClose={() => setDeleting(null)} />}
    </section>
  );
}
