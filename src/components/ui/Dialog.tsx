"use client";

import { useT } from "../i18n/Language";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

type Props = { title: string; onClose: () => void; children: ReactNode };

export function Dialog({ title, onClose, children }: Props) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  // Closed while still on the page, however it is removed, so the browser gives the focus back.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open) dialog?.showModal();
    // The browser starts on the first control, which is Close: start on the first one of the content instead.
    dialog?.querySelector<HTMLElement>(".dialog-body :is(input, textarea, select, button)")?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} className="dialog" aria-label={title} onClose={() => !ref.current?.open && onClose()}>
      <div className="dialog-head">
        <h2 className="display">{title}</h2>
        <button type="button" className="btn btn-square" onClick={onClose} aria-label={t("Close")}><CloseIcon /></button>
      </div>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}
