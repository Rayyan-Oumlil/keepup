"use client";

import { useState, type ClipboardEvent } from "react";
import { MAX_IMAGES, type ReferenceImage } from "@/lib/session/request";
import { toReferenceImage } from "./images";

/** Reference pictures waiting to go with the next request. */
export function useAttachments(onError: (message: string) => void) {
  const [images, setImages] = useState<ReferenceImage[]>([]);

  const attach = async (files: File[]) => {
    try {
      const added = await Promise.all(files.filter((f) => f.type.startsWith("image/")).map(toReferenceImage));
      setImages((current) => [...current, ...added].slice(0, MAX_IMAGES));
    } catch (error) {
      onError((error as Error).message);
    }
  };

  return {
    images,
    attach,
    paste(event: ClipboardEvent) {
      const files = [...event.clipboardData.files];
      if (!files.length) return;
      // Words copied along with a picture still go into the field.
      if (!event.clipboardData.types.includes("text/plain")) event.preventDefault();
      void attach(files);
    },
    remove: (index: number) => setImages((current) => current.filter((_, i) => i !== index)),
    clear: () => setImages([]),
  };
}
