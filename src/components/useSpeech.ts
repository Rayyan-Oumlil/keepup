"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/i18n/translate";
import { useLanguage } from "./i18n/Language";
import type { DraftEvent } from "@/lib/voice/draft";

const PAUSE_MS = 450;
const SPOKEN: Record<Language, string> = { en: "en-CA", fr: "fr-CA" };

type Result = ArrayLike<{ transcript: string }> & { isFinal: boolean };

type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<Result> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

function recognitionClass(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, new () => Recognition>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Push-to-talk on the browser's speech recognition. Chrome sends the audio to Google. */
export function useSpeech(onEvent: (event: DraftEvent) => void, onError: (message: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const language = useLanguage();
  const active = useRef<Recognition | null>(null);
  // Speech outlives the render that started it: always call what is current now.
  const handlers = useRef({ onEvent, onError });

  useEffect(() => {
    handlers.current = { onEvent, onError };
  });

  useEffect(() => setSupported(recognitionClass() !== null), []);
  useEffect(() => () => active.current?.abort(), []);

  const toggle = useCallback(() => {
    if (active.current) return active.current.stop();
    const Class = recognitionClass();
    if (!Class) return;
    const recognition = new Class();
    recognition.continuous = false;
    recognition.interimResults = true;
    // The browser knows the accent, unless the visitor reads Keepup in another language.
    recognition.lang = navigator.language.startsWith(language) ? navigator.language : SPOKEN[language];
    let timer: ReturnType<typeof setTimeout> | undefined;
    let finished = false;

    recognition.onresult = ({ results }) => {
      // Some browsers repeat the final result.
      if (finished) return;
      const parts = Array.from(results);
      const text = parts.map((r) => r[0].transcript).join(" ").trim();
      setTranscript(text);
      clearTimeout(timer);
      if (parts.every((r) => r.isFinal)) {
        finished = true;
        handlers.current.onEvent({ type: "final", text });
      } else {
        handlers.current.onEvent({ type: "interim", text });
        timer = setTimeout(() => handlers.current.onEvent({ type: "pause" }), PAUSE_MS);
      }
    };
    recognition.onerror = ({ error }) => {
      if (error !== "aborted" && error !== "no-speech") handlers.current.onError(`Microphone: ${error}`);
    };
    recognition.onend = () => {
      clearTimeout(timer);
      if (!finished) handlers.current.onEvent({ type: "cancel" });
      active.current = null;
      setListening(false);
      setTranscript("");
    };

    active.current = recognition;
    setListening(true);
    recognition.start();
  }, [language]);

  return { supported, listening, transcript, toggle };
}
