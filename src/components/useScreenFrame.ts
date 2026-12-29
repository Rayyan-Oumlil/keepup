"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { linkedPage, pageView } from "@/lib/spec/pages";
import { rootProps, type Spec } from "@/lib/spec/types";
import { themeVariables } from "@/lib/theme/css";

/** Draws one page of a screen in a sandboxed frame, to look at and not to edit. */
export function useScreenFrame(spec: Spec, page: string | null, onPage?: (id: string) => void): RefObject<HTMLIFrameElement | null> {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(0);
  const latest = useRef({ spec, onPage });
  useEffect(() => {
    latest.current = { spec, onPage };
  });

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== node.contentWindow) return;
      if (event.data.type === "ready") {
        node.contentWindow?.postMessage({ type: "view", view: { interactive: true } }, "*");
        setReady((n) => n + 1);
      } else if (event.data.type === "link") {
        const next = linkedPage(latest.current.spec, String(event.data.href));
        if (next) latest.current.onPage?.(next.id);
      }
    };
    window.addEventListener("message", onMessage);
    // The source is set after the listener exists, so "ready" cannot be missed.
    node.src = "/api/preview";
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // At most once per frame, since a screen may still be arriving.
  useEffect(() => {
    if (!ready) return;
    const message = { type: "render", spec: pageView(spec, page), vars: themeVariables(rootProps(spec)) };
    const handle = requestAnimationFrame(() => frame.current?.contentWindow?.postMessage(message, "*"));
    return () => cancelAnimationFrame(handle);
  }, [ready, spec, page]);

  useEffect(() => {
    if (page) frame.current?.contentWindow?.postMessage({ type: "top" }, "*");
  }, [page]);

  return frame;
}
