/** The homepage demonstration, as a list of moments. No timers here, so it can be tested. */
export type Word = { text: string; pin: 1 | 2 | null };

export type Frame = {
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

export function demoFrames(): Frame[] {
  const frames: Frame[] = [];
  let shown: Omit<Frame, "hold"> = { words: [], step: 0, pin1: false, pin2: false, big: false, green: false, dark: false };
  const push = (hold: number, changes: Partial<Frame> = {}) => {
    shown = { ...shown, ...changes };
    frames.push({ ...shown, hold });
  };
  const say = (text: string, changes: Partial<Frame> = {}, pin: Word["pin"] = null) =>
    push(WORD_MS, { ...changes, words: [...shown.words, { text, pin }] });
  const pause = () => push(500, { words: [] });

  push(700);
  [["A"], ["landing", 1], ["page"], ["for", 2], ["my", 3], ["focus", 4], ["app", 5]].forEach(([word, step]) =>
    say(word as string, step ? { step: step as number } : {}),
  );
  push(1300);
  pause();
  say("Make");
  say("this", { pin1: true }, 1);
  say("bigger");
  push(1300, { big: true });
  pause();
  say("and");
  say("this", { pin2: true }, 2);
  say("green");
  push(1300, { green: true });
  pause();
  ["Now", "make", "it", "dark"].forEach((word) => say(word));
  push(3200, { dark: true, pin1: false, pin2: false });
  return frames;
}
