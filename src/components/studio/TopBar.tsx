"use client";

import { useT } from "../i18n/Language";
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
  const t = useT();
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const bad = props.saveState === "failed" || props.saveState === "conflict";

  return (
    <header className="bar">
      <Logo onClick={props.onHome} />
      <button type="button" className="btn bar-wide" onClick={props.onHome}>{t("New screen")}</button>
      <div className="project">
        <button type="button" data-testid="project-name" title={t("Rename")} onClick={() => setDialog("rename")}>{props.name}</button>
        <small data-testid="save-state" data-bad={bad}>{t(SAVE_WORDS[props.saveState])}</small>
      </div>
      <Menu label={<MoreIcon />} name={t("Screen options")} square>
        <button type="button" className="btn" onClick={() => setDialog("rename")}>{t("Rename")}</button>
        <button type="button" className="btn" onClick={() => setDialog("delete")}>{t("Delete")}</button>
        {!isPublicSite() && <button type="button" className="btn bar-narrow" onClick={props.onOpenSettings}>{t("Settings")}</button>}
      </Menu>
      <span className="spacer" />
      <div className="seg bar-wide" role="group" aria-label={t("Preview width")}>
        {VIEWPORTS.map(({ name, Icon }) => (
          <button key={name} type="button" aria-label={t(name)} title={t(name)} aria-pressed={props.viewport === name} onClick={() => props.onViewport(name)}>
            <Icon />
          </button>
        ))}
      </div>
      <button type="button" className="btn btn-square" aria-label={t("Undo")} title={t("Undo (Ctrl+Z)")} disabled={!props.canUndo} onClick={props.onUndo}><UndoIcon /></button>
      <button type="button" className="btn btn-square" aria-label={t("Redo")} title={t("Redo (Ctrl+Shift+Z)")} disabled={!props.canRedo} onClick={props.onRedo}><RedoIcon /></button>
      <div className="seg" role="group" aria-label={t("View")}>
        <button type="button" aria-pressed={props.tab === "preview"} onClick={() => props.onTab("preview")}>{t("Preview")}</button>
        <button type="button" aria-pressed={props.tab === "code"} onClick={() => props.onTab("code")}>{t("Code")}</button>
      </div>
      <button type="button" className="btn" aria-pressed={props.trying} onClick={props.onTry}>{t("Try it")}</button>
      <button type="button" className="btn" disabled={!props.canCheck} onClick={props.onCheck}>{t("Check")}</button>
      <div className="bar-end">
        {props.children}
        {!isPublicSite() && <button type="button" className="btn bar-wide" data-testid="model" title={t("Settings")} onClick={props.onOpenSettings}>{props.model}</button>}
      </div>
      {dialog === "rename" && <RenameDialog name={props.name} onRename={props.onRename} onClose={() => setDialog(null)} />}
      {dialog === "delete" && <DeleteDialog name={props.name} onDelete={props.onDelete} onClose={() => setDialog(null)} />}
    </header>
  );
}
