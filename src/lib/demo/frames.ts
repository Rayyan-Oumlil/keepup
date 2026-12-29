import type { Language } from "@/lib/i18n/translate";

/** The homepage demonstration, as a list of moments. No timers here, so it can be tested. */
type Word = { text: string; pin: 1 | 2 | null };

type Frame = {
  /** How long to hold this moment. */
  hold: number;
  words: Word[];
  /** How many parts of the screen have been drawn, 0 to 5. */
  step: number;
  pin1: boolean;
  pin2: boolean;
  big: boolean;
  green: boolean;
  dark: boolean;
};

const WORD_MS = 330;

type Three = readonly [string, string, string];
type Script = {
  /** Each word, and the part of the screen that is drawn by the time it is said. */
  ask: readonly (readonly [string, number?])[];
  /** The middle word points at a part. */
  grow: Three;
  tint: Three;
  dark: readonly string[];
};

const SCRIPTS: Record<Language, Script> = {
  en: {
    ask: [["A"], ["landing", 1], ["page"], ["for", 2], ["my", 3], ["focus", 4], ["app", 5]],
    grow: ["Make", "this", "bigger"],
    tint: ["and", "this", "green"],
    dark: ["Now", "make", "it", "dark"],
  },
  fr: {
    ask: [["Une"], ["page", 1], ["d’accueil"], ["pour", 2], ["mon", 3], ["minuteur", 4], ["de concentration", 5]],
    grow: ["Mets", "ceci", "plus grand"],
    tint: ["et", "ceci", "en vert"],
    dark: ["Maintenant", "mets", "tout", "en sombre"],
  },
};

export function demoFrames(language: Language = "en"): Frame[] {
  const frames: Frame[] = [];
  let shown: Omit<Frame, "hold"> = { words: [], step: 0, pin1: false, pin2: false, big: false, green: false, dark: false };
  const push = (hold: number, changes: Partial<Frame> = {}) => {
    shown = { ...shown, ...changes };
    frames.push({ ...shown, hold });
  };
  const say = (text: string, changes: Partial<Frame> = {}, pin: Word["pin"] = null) =>
    push(WORD_MS, { ...changes, words: [...shown.words, { text, pin }] });
  const pause = () => push(500, { words: [] });

  const script = SCRIPTS[language];

  push(700);
  script.ask.forEach(([word, step]) => say(word, step ? { step } : {}));
  push(1300);
  pause();
  say(script.grow[0]);
  say(script.grow[1], { pin1: true }, 1);
  say(script.grow[2]);
  push(1300, { big: true });
  pause();
  say(script.tint[0]);
  say(script.tint[1], { pin2: true }, 2);
  say(script.tint[2]);
  push(1300, { green: true });
  pause();
  script.dark.forEach((word) => say(word));
  push(3200, { dark: true, pin1: false, pin2: false });
  return frames;
}
