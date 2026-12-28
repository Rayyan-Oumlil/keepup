"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "./Dialog";

type RenameProps = { name: string; onRename: (name: string) => void; onClose: () => void };

export function RenameDialog({ name, onRename, onClose }: RenameProps) {
  const [value, setValue] = useState(name);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = value.trim().slice(0, 80);
    if (next) onRename(next);
    onClose();
  };

  return (
    <Dialog title="Rename" onClose={onClose}>
      <form onSubmit={submit} className="form">
        <label>
          Project name
          <input className="field" value={value} maxLength={80} required autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setValue(e.target.value)} />
        </label>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-solid">Rename</button>
        </div>
      </form>
    </Dialog>
  );
}

type DeleteProps = { name: string; onDelete: () => void; onClose: () => void };

export function DeleteDialog({ name, onDelete, onClose }: DeleteProps) {
  return (
    <Dialog title="Delete this screen?" onClose={onClose}>
      <div className="form">
        <p className="hint">“{name}” and its history will be deleted. This cannot be undone.</p>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose} autoFocus>Keep it</button>
          <button type="button" className="btn btn-danger" onClick={() => (onDelete(), onClose())}>Delete</button>
        </div>
      </div>
    </Dialog>
  );
}
