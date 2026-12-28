"use client";

import { useCallback, useEffect } from "react";
import type { Session } from "@/lib/session/controller";
import type { KeyPress } from "../Preview";

const ARROWS = { ArrowUp: "parent", ArrowDown: "child", ArrowRight: "next", ArrowLeft: "prev" } as const;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT", "PRE"].includes(target.tagName);

const isUndoKey = (press: KeyPress | KeyboardEvent) => (press.ctrlKey || press.metaKey) && press.key.toLowerCase() === "z";

/** Escape, arrows and undo, from the app window or from inside the preview frame. */
export function useStudioKeys(session: Session, onEscape: () => void) {
  const onKey = useCallback(
    (press: KeyPress) => {
      if (press.key === "Escape") return void (session.stop(), session.select(null), onEscape());
      const direction = ARROWS[press.key as keyof typeof ARROWS];
      if (direction) session.navigate(direction);
      if (isUndoKey(press)) {
        if (press.shiftKey) session.redo();
        else session.undo();
      }
    },
    [session, onEscape],
  );

  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (event.defaultPrevented || (event.key !== "Escape" && isTyping(event.target))) return;
      // An open dialog handles its own keys.
      if (document.querySelector("dialog[open]")) return;
      // Keep the browser from scrolling or undoing while the screen is being navigated.
      const ours = (ARROWS[event.key as keyof typeof ARROWS] && session.getState().selected) || isUndoKey(event);
      if (ours) event.preventDefault();
      onKey(event);
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, [session, onKey]);

  return onKey;
}
