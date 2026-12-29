"use client";

import { useEffect, useRef, useState } from "react";
import type { Spec } from "@/lib/spec/types";
import { useScreenFrame } from "../useScreenFrame";

const WIDTH = 1024;
const HEIGHT = 768;

/** A small live picture of a saved screen, drawn by the same sandboxed frame as the preview. */
export function Thumbnail({ spec, title }: { spec: Spec; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useScreenFrame(spec, null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / WIDTH));
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="shot">
      <iframe ref={frame} title={title} sandbox="allow-scripts" tabIndex={-1} loading="lazy" style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }} />
    </div>
  );
}
