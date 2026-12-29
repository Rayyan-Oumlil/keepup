"use client";

import { useLanguage, useT } from "../i18n/Language";
import { useEffect, useState } from "react";
import { demoFrames } from "@/lib/demo/frames";
import { Wave } from "../ui/icons";

const FRAMES = { en: demoFrames("en"), fr: demoFrames("fr") };
const CARDS = [["Plan", "Drag tasks into blocks."], ["Focus", "One timer, no noise."], ["Review", "Your week at a glance."]];

/** Plays the frames in a loop. With reduced motion it starts paused on the finished screen. */
function usePlayback() {
  const frames = FRAMES[useLanguage()];
  const last = frames.length - 1;
  const [frame, setFrame] = useState(last);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      setPlaying(!motion.matches);
      setFrame(motion.matches ? last : 0);
    };
    apply();
    motion.addEventListener("change", apply);
    return () => motion.removeEventListener("change", apply);
  }, [last]);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setFrame((f) => (f + 1) % frames.length), frames[frame].hold);
    return () => clearTimeout(timer);
  }, [playing, frame, frames]);

  return { shown: frames[frame], playing, toggle: () => setPlaying((p) => !p) };
}

function Target({ pinned, number, children }: { pinned: boolean; number: number; children: React.ReactNode }) {
  return (
    <span className="demo-target" data-pinned={pinned}>
      {children}
      {pinned && <span className="pin-dot">{number}</span>}
    </span>
  );
}

const Bone = ({ height, width = "100%" }: { height: number; width?: string }) => <span className="skeleton" style={{ height, width }} />;

export function Demo() {
  const t = useT();
  const { shown, playing, toggle } = usePlayback();
  const has = (step: number) => shown.step >= step;

  return (
    <section className="demo-wrap" aria-label={t("Demonstration: a screen being built by voice")}>
      <div className="demo">
        <div className="demo-bar">
          <Wave />
          <div className="said" aria-hidden="true">
            {!shown.words.length && <span style={{ color: "var(--muted)" }}>{t("listening…")}</span>}
            {shown.words.map((word, i) =>
              word.pin ? (
                <span key={i} className="chip">{word.text}<span className="pin-dot">{word.pin}</span></span>
              ) : (
                <span key={i}>{word.text}</span>
              ),
            )}
          </div>
          <button type="button" className="btn" onClick={toggle}>{playing ? t("Pause") : t("Play")}</button>
        </div>
        <div className="demo-screen" data-dark={shown.dark} aria-hidden="true">
          <div className="demo-top">
            {has(1) ? (<><b>Lumen</b><span>{t("Features")} · {t("Pricing")} · {t("Log in")}</span></>) : <Bone height={16} width="40%" />}
          </div>
          <div className="demo-body">
            <div className="demo-copy">
              {has(2) ? (
                <Target pinned={shown.pin1} number={1}>
                  <span className="demo-title" data-big={shown.big}>{t("Focus, one block at a time.")}</span>
                </Target>
              ) : <Bone height={84} width="85%" />}
              {has(3) ? (
                <>
                  <p>{t("A timer that plans your day in blocks and shows where the hours went.")}</p>
                  <Target pinned={shown.pin2} number={2}>
                    <span className="demo-cta" data-green={shown.green}>{t("Start free")}</span>
                  </Target>
                </>
              ) : <Bone height={70} width="70%" />}
            </div>
            <div className="demo-art">
              {has(4) ? (
                <svg viewBox="0 0 190 190" fill="none" strokeLinecap="round">
                  <circle cx="95" cy="95" r="78" stroke="var(--d-line)" strokeWidth="14" />
                  <path d="M95 17a78 78 0 1 1-70 112" stroke="#c2410c" strokeWidth="14" />
                  <path d="M95 58v37l26 16" stroke="currentColor" strokeWidth="6" />
                </svg>
              ) : <Bone height={180} />}
            </div>
          </div>
          <div className="demo-cards">
            {has(5)
              ? CARDS.map(([title, body]) => <span key={title}><b>{t(title)}</b><small>{t(body)}</small></span>)
              : <Bone height={70} />}
          </div>
        </div>
      </div>
    </section>
  );
}
