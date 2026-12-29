"use client";

import { useT } from "../i18n/Language";
import { useState, type FormEvent } from "react";
import { Dialog } from "./Dialog";

type RenameProps = { name: string; onRename: (name: string) => void; onClose: () => void };

export function RenameDialog({ name, onRename, onClose }: RenameProps) {
  const t = useT();
  const [value, setValue] = useState(name);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = value.trim().slice(0, 80);
    if (next) onRename(next);
    onClose();
  };

  return (
    <Dialog title={t("Rename")} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <label>
          {t("Project name")}
          <input className="field" value={value} maxLength={80} required onFocus={(e) => e.target.select()} onChange={(e) => setValue(e.target.value)} />
        </label>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>{t("Cancel")}</button>
          <button type="submit" className="btn btn-solid">{t("Rename")}</button>
        </div>
      </form>
    </Dialog>
  );
}

type DeleteProps = { name: string; onDelete: () => void; onClose: () => void };

export function DeleteDialog({ name, onDelete, onClose }: DeleteProps) {
  const t = useT();
  return (
    <Dialog title={t("Delete this screen?")} onClose={onClose}>
      <div className="form">
        <p className="hint">{t("“{name}” and its history will be deleted. This cannot be undone.", { name })}</p>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>{t("Keep it")}</button>
          <button type="button" className="btn btn-danger" onClick={() => (onDelete(), onClose())}>{t("Delete")}</button>
        </div>
      </div>
    </Dialog>
  );
}
