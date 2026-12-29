"use client";

import { useT } from "../i18n/Language";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";

type Props = {
  label: string;
  value: number;
  className: string;
  style?: CSSProperties;
  /** Where the pointer is while dragging, in window pixels. */
  onDrag: (clientX: number) => void;
  /** An arrow key: pixels to move, negative for left. */
  onStep: (pixels: number) => void;
  onReset: () => void;
};

const STEP = 24;

/** A thin edge that can be dragged, or moved with the arrow keys. */
export function Splitter({ label, value, className, style, onDrag, onStep, onReset }: Props) {
  const t = useT();
  const down = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    // The preview frame would take the pointer during the drag, so it stops listening until the edge is let go.
    document.body.dataset.resizing = "true";
  };
  const up = () => void delete document.body.dataset.resizing;
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) onDrag(event.clientX);
  };
  const key = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    // The studio also uses the arrows, to move between parts of the screen.
    event.preventDefault();
    event.stopPropagation();
    onStep(event.key === "ArrowLeft" ? -STEP : STEP);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      tabIndex={0}
      title={t("{label}. Drag, or double-click to reset.", { label })}
      className={`splitter ${className}`}
      style={style}
      onPointerDown={down}
      onPointerMove={move}
      onLostPointerCapture={up}
      onDoubleClick={onReset}
      onKeyDown={key}
    />
  );
}
