"use client";

import { useT } from "../i18n/Language";
import { isPublicSite } from "@/lib/publicSite";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { ReferenceImage } from "@/lib/session/request";
import type { DraftEvent } from "@/lib/voice/draft";
import { PictureButton, PictureList } from "../Pictures";
import { MicIcon } from "../ui/icons";
import { useAttachments } from "../useAttachments";
import { useSpeech } from "../useSpeech";

type Props = {
  busy: boolean;
  onCreate: (text: string, images?: ReferenceImage[], versions?: boolean) => void;
  onError: (message: string) => void;
};

export function PromptBox({ busy, onCreate, onError }: Props) {
  const t = useT();
  const [text, setText] = useState("");
  const { images, attach, paste, remove, clear } = useAttachments(onError);
  const [versions, setVersions] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);

  const create = (spoken?: string) => {
    const request = (spoken ?? text).trim() || (images.length ? t("Build the screen in this picture") : "");
    if (!request) return field.current?.focus();
    onCreate(request, images.length ? images : undefined, versions);
    clear();
  };

  const speech = useSpeech((event: DraftEvent) => {
    if (event.type === "final") create(event.text);
  }, onError);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create();
  };
  const enter = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    create();
  };

  return (
    <div className="prompt">
      <form onSubmit={submit}>
        <textarea
          id="ask"
          ref={field}
          aria-label={t("Describe the screen you want")}
          rows={2}
          maxLength={4000}
          value={speech.listening ? speech.transcript : text}
          readOnly={speech.listening}
          placeholder={speech.listening ? t("Listening…") : t("Describe the screen you want")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={enter}
          onPaste={paste}
        />
        <PictureList images={images} onRemove={remove} />
        <div className="prompt-row">
          <PictureButton onFiles={attach} />
          <label className="choice" title={isPublicSite() ? t("Counts as three changes") : undefined}>
            <input type="checkbox" checked={versions} onChange={(e) => setVersions(e.target.checked)} />
            {t("Three versions")}
          </label>
          <span className="status" role="status">{speech.listening ? t("Listening…") : ""}</span>
          <span className="prompt-end">
            <button
              type="button"
              className="mic"
              aria-label={t("Say it out loud")}
              aria-pressed={speech.listening}
              disabled={!speech.supported}
              title={speech.supported ? t("Your browser may send audio to its speech service.") : t("This browser has no speech recognition")}
              onClick={speech.toggle}
            >
              <MicIcon />
            </button>
            <button type="submit" className="btn btn-solid" disabled={busy}>{busy ? t("Opening…") : t("Create")}</button>
          </span>
        </div>
      </form>
    </div>
  );
}
