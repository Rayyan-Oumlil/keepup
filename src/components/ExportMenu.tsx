"use client";

import { componentSource } from "@/lib/export/components";
import { isEmptySpec, type Spec } from "@/lib/spec/types";
import { download, postJson } from "./api";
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
  const empty = isEmptySpec(spec);
  const run = (task: () => Promise<string>) => () => void task().then(onDone, (e: Error) => onError(e.message));

  const copy = run(async () => {
    const code = selected ? componentSource(spec, selected, "Component") : componentSource(spec, spec.root, "Screen");
    await navigator.clipboard.writeText(code);
    return selected ? "Copied the selected element as a React component." : "Copied the screen as a React component.";
  });
  const zip = run(async () => {
    await download("/api/export", { spec }, "keepup-export.zip");
    return "Downloaded a Vite project.";
  });
  const write = run(async () => {
    const result = await postJson<{ folder: string; files: string[] }>("/api/export/write", { spec, name, projectId });
    return `Wrote ${result.files.length} files to ${result.folder}`;
  });

  return (
    <Menu label="Export">
      <div style={{ display: "grid", gap: 6 }}>
        <button className="btn btn-soft" disabled={empty} onClick={copy}>{selected ? "Copy selected element" : "Copy React code"}</button>
        <button className="btn btn-soft" disabled={empty} onClick={zip}>Download project (.zip)</button>
        <button className="btn btn-soft" disabled={empty || !folder} title={folder ?? "Set the folder in Settings"} onClick={write}>
          Write to folder
        </button>
        <button className="btn btn-soft" onClick={onImport}>Import HTML…</button>
      </div>
    </Menu>
  );
}
