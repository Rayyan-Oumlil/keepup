"use client";

import { useT } from "./i18n/Language";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { linkedPage, pageView, shownPage } from "@/lib/spec/pages";
import { isEmptySpec, rootProps, type Spec } from "@/lib/spec/types";
import { screenWidth } from "@/lib/studio/sizes";
import { themeVariables } from "@/lib/theme/css";
import { Splitter } from "./ui/Splitter";

export type Viewport = "mobile" | "tablet" | "desktop";
export type Issue = { id: string; help: string; impact: string | null; key: string | null };
export type Report = { width: number; issues: Issue[]; error?: string };
export type KeyPress = { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean };

const WIDTHS: Record<Viewport, number> = { mobile: 390, tablet: 834, desktop: 1280 };

const EDGE = 14;

type Props = {
  spec: Spec;
  /** The page wanted, by id. The first one shows when it does not exist. */
  page: string | null;
  /** A link to another page was followed. */
  onPage: (id: string) => void;
  viewport: Viewport;
  /** A width dragged by hand, in place of the viewport's own. */
  custom: number | null;
  onWidth: (width: number | null) => void;
  selected: string | null;
  /** Every pinned element, in number order. Numbers show when there is more than one. */
  pins: string[];
  interactive: boolean;
  draft: boolean;
  working: boolean;
  /** A change to an existing screen is arriving: show what it adds. */
  follow: boolean;
  /** Increase to run the checks once. */
  checkRun: number;
  /** `add` is true for Shift, Ctrl or Command clicks. */
  onSelect: (key: string | null, add: boolean) => void;
  onHover: (key: string | null) => void;
  onKey: (press: KeyPress) => void;
  onReport: (report: Report) => void;
  /** Shown while there is no screen. */
  empty: ReactNode;
  /** Something lies over the preview, so it must not take the keyboard. */
  covered: boolean;
};

export function Preview(props: Props) {
  const t = useT();
  const { spec: whole, page: wanted, viewport, custom, onWidth, selected, pins, interactive, draft, working, follow, checkRun, empty, covered } = props;
  const pane = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const handlers = useRef(props);
  const [ready, setReady] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const page = shownPage(whole, wanted)?.id ?? null;
  const spec = useMemo(() => pageView(whole, page), [whole, page]);

  const post = (message: unknown) => frame.current?.contentWindow?.postMessage(message, "*");

  useEffect(() => {
    handlers.current = props;
  });

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      const data = event.data;
      if (data.type === "ready") setReady((n) => n + 1);
      else if (data.type === "click") handlers.current.onSelect(data.key, data.add === true);
      else if (data.type === "hover") handlers.current.onHover(data.key);
      else if (data.type === "link") {
        const next = linkedPage(handlers.current.spec, String(data.href));
        if (next) handlers.current.onPage(next.id);
      } else if (data.type === "key") handlers.current.onKey(data);
      else if (data.type === "report") handlers.current.onReport(data);
    };
    window.addEventListener("message", onMessage);
    // The frame may have loaded before this listener existed, so load it now.
    if (frame.current) frame.current.src = "/api/preview";
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // The frame is not told when the pointer leaves it. Pointer events seen out here mean it has.
  useEffect(() => {
    const leave = () => post({ type: "unhover" });
    window.addEventListener("pointermove", leave);
    return () => window.removeEventListener("pointermove", leave);
  }, []);

  useEffect(() => {
    if (!pane.current) return;
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(pane.current);
    return () => observer.disconnect();
  }, []);

  // At most one redraw per frame while a reply is streaming in.
  useEffect(() => {
    if (!ready) return;
    const vars = themeVariables(rootProps(spec));
    const handle = requestAnimationFrame(() => post({ type: "render", spec, vars, follow }));
    return () => cancelAnimationFrame(handle);
  }, [ready, spec, follow]);

  useEffect(() => {
    if (ready && page) post({ type: "top" });
  }, [ready, page]);

  useEffect(() => {
    if (ready) post({ type: "view", view: { selected, pins: pins.length > 1 ? pins : [], interactive } });
  }, [ready, selected, pins, interactive]);

  useEffect(() => {
    if (ready && checkRun) post({ type: "check" });
  }, [ready, checkRun]);

  // Room on both sides for the edges that resize the screen.
  const room = Math.max(0, size.width - 2 * EDGE);
  const width = custom !== null && room ? screenWidth(custom, room) : WIDTHS[viewport];
  const scale = room ? Math.min(1, room / width) : 1;
  const shown = width * scale;
  const left = Math.max(EDGE, (size.width - shown) / 2);

  // The screen stays centred, so each edge moves half of the change.
  const drag = (clientX: number) => {
    const box = pane.current?.getBoundingClientRect();
    if (box) onWidth(screenWidth(2 * Math.abs(clientX - (box.left + box.width / 2)), room));
  };
  const edge = (side: "left" | "right") => (
    <Splitter
      label={side === "left" ? t("Screen width, left edge") : t("Screen width, right edge")}
      value={width}
      className="splitter-screen"
      style={{ left: side === "left" ? left - EDGE : left + shown }}
      onDrag={drag}
      onStep={(pixels) => onWidth(screenWidth(shown + (side === "left" ? -pixels : pixels) * 2, room))}
      onReset={() => onWidth(null)}
    />
  );

  return (
    <div ref={pane} data-testid="canvas" data-working={working} inert={covered} style={{ position: "absolute", inset: 0, overflow: "clip", overflowClipMargin: 24 }}>
      <iframe
        ref={frame}
        title={t("Preview")}
        data-testid="preview"
        className="frame"
        data-empty={isEmptySpec(spec)}
        sandbox="allow-scripts"
        style={{
          left,
          width,
          height: size.height / scale,
          transform: `scale(${scale})`,
          opacity: draft ? 0.72 : undefined,
        }}
      />
      {isEmptySpec(spec) ? (
        empty
      ) : (
        <>
          {edge("left")}
          {edge("right")}
          {custom !== null && <output className="screen-size">{width} px</output>}
        </>
      )}
    </div>
  );
}
