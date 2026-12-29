"use client";

import { useEffect, useRef, useState } from "react";
import { pageView } from "@/lib/spec/pages";
import { rootProps, type Spec } from "@/lib/spec/types";
import { themeVariables } from "@/lib/theme/css";

const WIDTH = 1024;
const HEIGHT = 768;

/** A small live picture of a saved screen, drawn by the same sandboxed frame as the preview. */
export function Thumbnail({ spec, title }: { spec: Spec; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0);
  const [ready, setReady] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / WIDTH));
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const onReady = (event: MessageEvent) => {
      if (event.source !== node.contentWindow || event.data.type !== "ready") return;
      node.contentWindow?.postMessage({ type: "view", view: { interactive: true } }, "*");
      setReady((n) => n + 1);
    };
    window.addEventListener("message", onReady);
    // The source is set after the listener exists, so "ready" cannot be missed.
    node.src = "/api/preview";
    return () => window.removeEventListener("message", onReady);
  }, []);

  // At most once per frame, since a screen may still be arriving.
  useEffect(() => {
    if (!ready) return;
    const message = { type: "render", spec: pageView(spec, null), vars: themeVariables(rootProps(spec)) };
    const handle = requestAnimationFrame(() => frame.current?.contentWindow?.postMessage(message, "*"));
    return () => cancelAnimationFrame(handle);
  }, [ready, spec]);

  return (
    <div ref={box} className="shot">
      <iframe ref={frame} title={title} sandbox="allow-scripts" tabIndex={-1} loading="lazy" style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }} />
    </div>
  );
}
