"use client";

import { useT } from "./i18n/Language";
import { useRef } from "react";
import type { ReferenceImage } from "@/lib/session/request";
import { PictureIcon } from "./ui/icons";

/** The pictures already attached, each removable. */
export function PictureList({ images, onRemove }: { images: ReferenceImage[]; onRemove: (index: number) => void }) {
  const t = useT();
  if (!images.length) return null;
  return (
    <div className="pictures">
      {images.map((image, i) => (
        <button key={image.data.slice(-24) + i} type="button" className="picture" title={t("Remove picture")} onClick={() => onRemove(i)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:${image.mediaType};base64,${image.data}`} alt={t("Reference {number}", { number: i + 1 })} /> {t("Remove")}
        </button>
      ))}
    </div>
  );
}

export function PictureButton({ onFiles, compact }: { onFiles: (files: File[]) => void; compact?: boolean }) {
  const t = useT();
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={picker} type="file" accept="image/*" multiple hidden onChange={(e) => (onFiles([...(e.target.files ?? [])]), (e.target.value = ""))} />
      <button
        type="button"
        className={compact ? "btn btn-square" : "btn"}
        onClick={() => picker.current?.click()}
        aria-label={t("Add a picture")}
        title={t("Attach a screenshot as reference (or paste one)")}
      >
        <PictureIcon />
        {!compact && t("Add a picture")}
      </button>
    </>
  );
}
