/**
 * The interface is written in English and the English text is its own key, so a message made
 * anywhere (the server, the session, a dialog) can be translated where it is shown.
 * `{name}` in a key stands for something filled in.
 */
import { FRENCH } from "./fr";

export const LANGUAGES = ["en", "fr"] as const;
export type Language = (typeof LANGUAGES)[number];
export type Translate = (text: string, values?: Record<string, string | number>) => string;

export const LANGUAGE_COOKIE = "keepup-lang";

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : whole));

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Keys with something filled in, to recognise messages that arrive already filled. */
const PATTERNS = Object.keys(FRENCH)
  .filter((key) => /\{\w+\}/.test(key))
  .map((key) => ({
    key,
    names: [...key.matchAll(/\{(\w+)\}/g)].map((match) => match[1]),
    pattern: new RegExp(`^${key.split(/\{\w+\}/).map(escaped).join("(.+)")}$`, "s"),
  }));

function french(text: string): string {
  if (Object.hasOwn(FRENCH, text)) return FRENCH[text];
  for (const { key, names, pattern } of PATTERNS) {
    const found = pattern.exec(text);
    if (found) return fill(FRENCH[key], Object.fromEntries(names.map((name, i) => [name, french(found[i + 1])])));
  }
  return text;
}

const english: Translate = (text, values) => (values ? fill(text, values) : text);
const TRANSLATORS: Record<Language, Translate> = {
  en: english,
  fr: (text, values) => (values ? fill(FRENCH[text] ?? text, values) : french(text)),
};

export const translator = (language: Language): Translate => TRANSLATORS[language];

const isLanguage = (value: string | undefined): value is Language => LANGUAGES.some((language) => language === value);

/** What the visitor chose, or else the first language of their browser that Keepup speaks. */
export function languageFrom(chosen: string | undefined, accepted: string | null): Language {
  if (isLanguage(chosen)) return chosen;
  const wanted = (accepted ?? "").split(",").map((entry) => entry.trim().slice(0, 2).toLowerCase());
  return wanted.find(isLanguage) ?? "en";
}
