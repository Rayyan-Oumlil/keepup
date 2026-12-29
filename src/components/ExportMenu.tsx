"use client";

import { useT } from "./i18n/Language";
import { isPublicSite } from "@/lib/publicSite";
import { isEmptySpec, type Spec } from "@/lib/spec/types";
import { download, postJson } from "./api";
import { copyCode } from "./copyCode";
import { Menu } from "./ui/Menu";

type Props = {
  spec: Spec;
  name: string;
  projectId: string;
  selected: string | null;
  folder: string | undefined;
  onDone: (message: string) => void;
  onError: (message: string) => void;
  onImport: () => void;
};

export function ExportMenu({ spec, name, projectId, selected, folder, onDone, onError, onImport }: Props) {
  const t = useT();
  const empty = isEmptySpec(spec);
  const run = (task: () => Promise<string>) => () => void task().then(onDone, (e: Error) => onError(e.message));

  const copy = run(() => copyCode(spec, selected));
  const zip = run(async () => {
    await download("/api/export", { spec }, "keepup-export.zip");
    return t("Downloaded the project. README.md says how to run it.");
  });
  const write = run(async () => {
    const result = await postJson<{ folder: string; files: string[] }>("/api/export/write", { spec, name, projectId });
    return t("Wrote {count} files to {folder}", { count: result.files.length, folder: result.folder });
  });

  return (
    <Menu label={t("Export")}>
      <div style={{ display: "grid", gap: 6 }}>
        <button className="btn" disabled={empty} onClick={copy}>{selected ? t("Copy selected element") : t("Copy React code")}</button>
        <button className="btn" disabled={empty} onClick={zip}>{t("Download project (.zip)")}</button>
        {!isPublicSite() && (
          <button className="btn" disabled={empty || !folder} title={folder ?? t("Set the folder in Settings")} onClick={write}>
            {t("Write to folder")}
          </button>
        )}
        <button className="btn" onClick={onImport}>{t("Import HTML…")}</button>
      </div>
    </Menu>
  );
}
