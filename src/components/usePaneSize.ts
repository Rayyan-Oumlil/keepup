"use client";

import { useCallback, useEffect, useState } from "react";

/** A width the person chose by dragging, remembered in this browser. Null means automatic. */
export function usePaneSize(name: string): [number | null, (size: number | null) => void] {
  const key = `keepup.${name}`;
  const [size, setSize] = useState<number | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved !== null && Number.isFinite(Number(saved))) setSize(Number(saved));
    } catch {
      // Storage can be switched off; the automatic size is then the right one.
    }
  }, [key]);

  const choose = useCallback(
    (next: number | null) => {
      setSize(next);
      try {
        if (next === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, String(next));
      } catch {
        // Only the memory of the choice is lost.
      }
    },
    [key],
  );
  return [size, choose];
}
