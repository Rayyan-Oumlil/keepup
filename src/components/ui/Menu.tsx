"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  label: ReactNode;
  /** Needed when the label is only an icon. */
  name?: string;
  square?: boolean;
  children: ReactNode;
};

/** A dropdown that closes on Escape or a click anywhere else. */
export function Menu({ label, name, square, children }: Props) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: Event) => {
      const menu = ref.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    };
    // Heard before anything else, so that the same Escape does not also stop or deselect.
    const escape = (event: KeyboardEvent) => {
      const menu = ref.current;
      if (event.key !== "Escape" || !menu?.open) return;
      event.preventDefault();
      menu.open = false;
      menu.querySelector("summary")?.focus();
    };
    window.addEventListener("keydown", escape, true);
    window.addEventListener("pointerdown", close);
    // A click inside the preview frame never reaches this window.
    const blur = () => ref.current && (ref.current.open = false);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("blur", blur);
    };
  }, []);

  return (
    <details ref={ref} className="menu">
      <summary className={square ? "btn btn-square" : "btn btn-soft"} aria-label={name}>{label}</summary>
      {/* Choosing an action closes the menu; fields inside it stay usable. */}
      <div className="menu-panel" onClick={(e) => (e.target as Element).closest("button") && ref.current && (ref.current.open = false)}>{children}</div>
    </details>
  );
}
