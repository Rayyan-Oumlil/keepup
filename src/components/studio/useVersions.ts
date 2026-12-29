"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Translate } from "@/lib/i18n/translate";
import type { Session } from "@/lib/session/controller";
import { drawVersions, type Asked, type Version } from "@/lib/session/versions";
import { isEmptySpec } from "@/lib/spec/types";
import { fetcher } from "../useSession";

type Versions = {
  /** Null when there is nothing to choose. */
  versions: Version[] | null;
  draw: (asked: Asked) => void;
  again: () => void;
  pick: (index: number) => void;
  stop: () => void;
};

export function useVersions(session: Session, t: Translate): Versions {
  const [versions, setVersions] = useState<Version[] | null>(null);
  const asked = useRef<Asked>({ text: "" });
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);

  const draw = useCallback(
    (next: Asked) => {
      running.current?.abort();
      const controller = new AbortController();
      running.current = controller;
      asked.current = next;
      void drawVersions({ ...next, fetcher, signal: controller.signal, onChange: setVersions, onLeft: session.counted });
    },
    [session],
  );

  /** Keeps what was drawn so far. */
  const stop = () => {
    running.current?.abort();
    const drawn = versions?.map((version) => ({ ...version, working: false })) ?? null;
    setVersions(drawn?.some(({ spec }) => !isEmptySpec(spec)) ? drawn : null);
  };

  /** The others stay in the history, as branches beside the chosen one. */
  const pick = (index: number) => {
    running.current?.abort();
    const { text } = asked.current;
    versions?.forEach(({ spec, error }, i) => {
      if (i === index || error || isEmptySpec(spec)) return;
      session.apply(spec, t("Version {number}: {text}", { number: i + 1, text }));
      session.undo();
    });
    if (versions) session.apply(versions[index].spec, text);
    setVersions(null);
  };

  return { versions, draw, again: () => draw(asked.current), pick, stop };
}
