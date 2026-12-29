"use client";

import { createContext, useContext, type ReactNode } from "react";
import { LANGUAGE_COOKIE, translator, type Language, type Translate } from "@/lib/i18n/translate";

const Context = createContext<Language>("en");

export function LanguageProvider({ language, children }: { language: Language; children: ReactNode }) {
  return <Context value={language}>{children}</Context>;
}

export const useLanguage = (): Language => useContext(Context);
export const useT = (): Translate => translator(useLanguage());

const YEAR = 31_536_000;

/** Offers the other language, in its own words. The page is read again, so the server speaks it too. */
export function LanguageButton() {
  const other: Language = useLanguage() === "fr" ? "en" : "fr";
  const change = () => {
    document.cookie = `${LANGUAGE_COOKIE}=${other}; path=/; max-age=${YEAR}; samesite=lax`;
    window.location.reload();
  };
  const name = other === "fr" ? "Français" : "English";
  return <button type="button" className="btn" lang={other} aria-label={`${name} (${other.toUpperCase()})`} title={name} onClick={change}>{other.toUpperCase()}</button>;
}
