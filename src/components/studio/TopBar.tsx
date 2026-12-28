"use client";

import { isPublicSite } from "@/lib/publicSite";
import { useState, type ReactNode } from "react";
import type { SaveState } from "@/lib/session/autosave";
import type { Viewport } from "../Preview";
import { DesktopIcon, Logo, MoreIcon, PhoneIcon, RedoIcon, TabletIcon, UndoIcon } from "../ui/icons";
import { Menu } from "../ui/Menu";
import { DeleteDialog, RenameDialog } from "../ui/NameDialog";

export type Tab = "preview" | "code";

const VIEWPORTS: { name: Viewport; Icon: () => ReactNode }[] = [
  { name: "mobile", Icon: PhoneIcon },
  { name: "tablet", Icon: TabletIcon },
  { name: "desktop", Icon: DesktopIcon },
];
const SAVE_WORDS: Record<SaveState, string> = { saved: "Saved", saving: "Saving…", failed: "Not saved", conflict: "Not saved" };

type Props = {
  name: string;
  saveState: SaveState;
  onHome: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Null when the screen was dragged to its own width. */
  viewport: Viewport | null;
  onViewport: (viewport: Viewport) => void;
  tab: Tab;
  onTab: (tab: Tab) => void;
  trying: boolean;
  onTry: () => void;
  canCheck: boolean;
  onCheck: () => void;
  model: string;
  onOpenSettings: () => void;
  /** The style and export menus. */
  children: ReactNode;
};

export function TopBar(props: Props) {
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const bad = props.saveState === "failed" || props.saveState === "conflict";

  return (
    <header className="bar">
      <Logo onClick={props.onHome} />
      <button type="button" className="btn bar-wide" onClick={props.onHome}>New screen</button>
      <div className="project">
        <button type="button" data-testid="project-name" title="Rename" onClick={() => setDialog("rename")}>{props.name}</button>
        <small data-testid="save-state" data-bad={bad}>{SAVE_WORDS[props.saveState]}</small>
      </div>
      <Menu label={<MoreIcon />} name="Screen options" square>
        <button type="button" className="btn" onClick={() => setDialog("rename")}>Rename</button>
        <button type="button" className="btn" onClick={() => setDialog("delete")}>Delete</button>
        {!isPublicSite() && <button type="button" className="btn bar-narrow" onClick={props.onOpenSettings}>Settings</button>}
      </Menu>
      <span className="spacer" />
      <div className="seg bar-wide" role="group" aria-label="Preview width">
        {VIEWPORTS.map(({ name, Icon }) => (
          <button key={name} type="button" aria-label={name} title={name} aria-pressed={props.viewport === name} onClick={() => props.onViewport(name)}>
            <Icon />
          </button>
        ))}
      </div>
      <button type="button" className="btn btn-square" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!props.canUndo} onClick={props.onUndo}><UndoIcon /></button>
      <button type="button" className="btn btn-square" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!props.canRedo} onClick={props.onRedo}><RedoIcon /></button>
      <div className="seg" role="group" aria-label="View">
        <button type="button" aria-pressed={props.tab === "preview"} onClick={() => props.onTab("preview")}>Preview</button>
        <button type="button" aria-pressed={props.tab === "code"} onClick={() => props.onTab("code")}>Code</button>
      </div>
      <button type="button" className="btn" aria-pressed={props.trying} onClick={props.onTry}>Try it</button>
      <button type="button" className="btn" disabled={!props.canCheck} onClick={props.onCheck}>Check</button>
      <div className="bar-end">
        {props.children}
        {!isPublicSite() && <button type="button" className="btn bar-wide" data-testid="model" title="Settings" onClick={props.onOpenSettings}>{props.model}</button>}
      </div>
      {dialog === "rename" && <RenameDialog name={props.name} onRename={props.onRename} onClose={() => setDialog(null)} />}
      {dialog === "delete" && <DeleteDialog name={props.name} onDelete={props.onDelete} onClose={() => setDialog(null)} />}
    </header>
  );
}
