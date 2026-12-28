"use client";

import { useEffect, useRef, useState } from "react";
import type { Spec } from "@/lib/spec/types";
import { themeVariables } from "@/lib/theme/css";

const WIDTH = 1024;
const HEIGHT = 768;

/** A small live picture of a saved screen, drawn by the same sandboxed frame as the preview. */
export function Thumbnail({ spec, title }: { spec: Spec; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / WIDTH));
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const draw = (event: MessageEvent) => {
      if (event.source !== node.contentWindow || event.data.type !== "ready") return;
      const vars = themeVariables(spec.elements[spec.root]?.props);
      node.contentWindow?.postMessage({ type: "render", spec, vars }, "*");
      node.contentWindow?.postMessage({ type: "view", view: { interactive: true } }, "*");
    };
    window.addEventListener("message", draw);
    // The source is set after the listener exists, so "ready" cannot be missed.
    node.src = "/api/preview";
    return () => window.removeEventListener("message", draw);
  }, [spec]);

  return (
    <div ref={box} className="shot">
      <iframe ref={frame} title={title} sandbox="allow-scripts" tabIndex={-1} loading="lazy" style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }} />
    </div>
  );
}
