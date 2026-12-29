"use client";

import { useT } from "../i18n/Language";
import { useEffect, useState, type FormEvent } from "react";
import type { Translate } from "@/lib/i18n/translate";
import type { Notice } from "@/lib/session/controller";
import type { ReferenceImage } from "@/lib/session/request";
import { PictureButton, PictureList } from "../Pictures";
import { CloseIcon, MicIcon, Wave } from "../ui/icons";
import { useAttachments } from "../useAttachments";

export type Chip = { label: string; run: () => void };
type Target = { key: string; label: string };

type Props = {
  notice: Notice | null;
  onRetry: (() => void) | null;
  chips: Chip[];
  targets: Target[];
  onUnpin: (key: string) => void;
  /** Null when pinning makes no sense right now. */
  pinMode: boolean | null;
  /** There is no screen yet. */
  empty: boolean;
  onPinMode: () => void;
  working: boolean;
  /** Changes left today, once the hosted site has said so. */
  left: number | null;
  onStop: () => void;
  /** Requests waiting for the current drawing to finish. */
  queued: string[];
  onUnqueue: (index: number) => void;
  /** Waiting requests that will not run, to be put back in the field. */
  returned: { id: number; text: string } | null;
  onSubmit: (text: string, images?: ReferenceImage[]) => void;
  speech: { supported: boolean; listening: boolean; transcript: string; toggle: () => void };
  onError: (message: string) => void;
};

function placeholder(t: Translate, listening: boolean, working: boolean, targets: number, empty: boolean): string {
  if (listening) return "Listening…";
  if (working) return t("Type the next change, it runs after this one");
  if (targets > 1) return t("Use the numbers, or say “these”");
  if (targets === 1) return t("What should change about this?");
  return empty ? t("Describe a screen") : t("Click a part and say what to change");
}

const leftWords = (t: Translate, left: number) =>
  left === 0 ? t("No changes left today") : left === 1 ? t("1 change left today") : t("{left} changes left today", { left });

/** What the next request is about, numbered when there are several. */
function Targets({ targets, onUnpin }: { targets: Target[]; onUnpin: (key: string) => void }) {
  const t = useT();
  return (
    <div className="targets">
      {targets.map((target, i) => (
        <button key={target.key} type="button" className="target" data-testid="target" title={t("Stop editing this")} onClick={() => onUnpin(target.key)}>
          {targets.length > 1 && <span className="pin-dot">{i + 1}</span>}
          <span>{target.label}</span>
          <CloseIcon />
        </button>
      ))}
    </div>
  );
}

function Queue({ queued, onUnqueue }: Pick<Props, "queued" | "onUnqueue">) {
  const t = useT();
  if (!queued.length) return null;
  return (
    <ul className="queue" aria-label={t("Waiting to run")}>
      {queued.map((request, i) => (
        <li key={`${i}-${request}`} data-testid="queued">
          <span className="queue-when">{i ? t("Then") : t("Next")}</span>
          <span className="queue-text">{request}</span>
          <button type="button" aria-label={t("Remove: {request}", { request })} onClick={() => onUnqueue(i)}>
            <CloseIcon />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Dock(props: Props) {
  const t = useT();
  const { notice, targets, speech, working } = props;
  const [text, setText] = useState("");
  const { images, attach, paste, remove, clear } = useAttachments(props.onError);

  useEffect(() => {
    const back = props.returned?.text;
    if (back) setText((current) => current || back);
  }, [props.returned]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    const request = text.trim() || (images.length ? t("Build the screen in this picture") : "");
    if (!request) return;
    props.onSubmit(request, images.length ? images : undefined);
    setText("");
    clear();
  };

  return (
    <div className="dock">
      <div className="dock-top">
        <span role="status" data-testid="notice" data-kind={notice?.kind}>
          {(notice && t(notice.text)) ?? (working && <><Wave /> {t("Drawing…")}</>)}
        </span>
        {working && <button type="button" className="btn" onClick={props.onStop}>{t("Stop")}</button>}
        {props.onRetry && <button type="button" className="btn" onClick={props.onRetry}>{t("Try again")}</button>}
        {props.chips.map((chip) => (
          <button key={chip.label} type="button" className="btn" onClick={chip.run}>{chip.label}</button>
        ))}
        {props.pinMode !== null && (
          <button type="button" className="btn" aria-pressed={props.pinMode} onClick={props.onPinMode} title={t("Or Shift+click parts of the screen")}>
            {t("Pin more")}
          </button>
        )}
      </div>
      <Queue queued={props.queued} onUnqueue={props.onUnqueue} />
      <PictureList images={images} onRemove={remove} />
      <form onSubmit={send} className="dock-input">
        {targets.length > 0 && <Targets targets={targets} onUnpin={props.onUnpin} />}
        <input
          type="text"
          aria-label={t("Request")}
          maxLength={4000}
          value={speech.listening ? speech.transcript : text}
          readOnly={speech.listening}
          placeholder={placeholder(t, speech.listening, working, targets.length, props.empty)}
          onChange={(e) => setText(e.target.value)}
          onPaste={paste}
        />
        <PictureButton compact onFiles={attach} />
        <button
          type="button"
          className="mic"
          aria-label={t("Mic")}
          aria-pressed={speech.listening}
          disabled={!speech.supported}
          title={speech.supported ? t("Push to talk. Your browser may send audio to its speech service.") : t("This browser has no speech recognition")}
          onClick={speech.toggle}
        >
          <MicIcon />
        </button>
        <button type="submit" className="btn btn-solid">{t("Send")}</button>
      </form>
      {props.left !== null && <p className="dock-left" data-testid="left">{leftWords(t, props.left)}</p>}
    </div>
  );
}
