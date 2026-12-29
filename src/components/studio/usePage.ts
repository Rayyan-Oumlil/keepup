"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@/lib/session/controller";
import { pagesOf, shownPage } from "@/lib/spec/pages";
import type { Spec } from "@/lib/spec/types";

/** Which page of the screen is on show. A page added to an existing screen is shown as it is drawn. */
export function usePage(spec: Spec, session: Session): { page: string | null; setPage: (id: string) => void } {
  const [page, show] = useState<string | null>(null);
  const known = useRef<{ root: string; ids: string[] } | null>(null);
  const ids = useMemo(() => pagesOf(spec).map((p) => p.id), [spec]);

  useEffect(() => {
    const before = known.current;
    known.current = { root: spec.root, ids };
    // A screen being drawn from nothing stays on its first page.
    if (!before?.root || session.getState().history.nodes.length < 2) return;
    const added = ids.filter((id) => !before.ids.includes(id));
    if (added.length) show(added[added.length - 1]);
  }, [spec, ids, session]);

  const name = shownPage(spec, page)?.name ?? null;
  useEffect(() => session.look(name), [session, name]);

  const setPage = useCallback(
    (id: string) => {
      // What was picked is no longer on screen.
      session.select(null);
      show(id);
    },
    [session],
  );
  return { page, setPage };
}
