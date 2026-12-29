"use client";

import { useT } from "./i18n/Language";
import { useState, type FormEvent } from "react";
import { PROVIDER_NAMES, PROVIDERS, type ProviderName } from "@/lib/model/providers";
import type { PublicSettings } from "@/lib/server/settings";
import { postJson } from "./api";
import { Dialog } from "./ui/Dialog";

type Props = { settings: PublicSettings | null; onSaved: (settings: PublicSettings) => void; onClose: () => void };

type Status = { kind: "ok" | "error" | "busy"; text: string } | null;

const defaults = (provider: ProviderName) => ({
  designModel: PROVIDERS[provider].designModel,
  editModel: PROVIDERS[provider].editModel,
});

export function SettingsDialog({ settings, onSaved, onClose }: Props) {
  const t = useT();
  const [provider, setProvider] = useState<ProviderName>(settings?.provider ?? "claude-code");
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(settings?.baseUrl ?? "http://127.0.0.1:11434/v1");
  const [models, setModels] = useState(settings ? { designModel: settings.designModel, editModel: settings.editModel } : defaults("claude-code"));
  const [exportDir, setExportDir] = useState(settings?.exportDir ?? "");
  const [available, setAvailable] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>(null);

  const info = PROVIDERS[provider];
  const hasSavedKey = settings?.provider === provider && settings.hasKey;
  const target = { provider, apiKey: apiKey || undefined, baseUrl: provider === "custom" ? baseUrl : undefined };

  const change = (next: ProviderName) => {
    setProvider(next);
    setApiKey("");
    setAvailable([]);
    setStatus(null);
    setModels(settings?.provider === next ? { designModel: settings.designModel, editModel: settings.editModel } : defaults(next));
  };

  const test = async () => {
    setStatus({ kind: "busy", text: t("Checking…") });
    try {
      const { models: list } = await postJson<{ models: string[] }>("/api/settings/test", target);
      setAvailable(list);
      const missing = Object.values(models).filter((m) => list.length && !list.includes(m));
      setStatus(
        missing.length
          ? { kind: "error", text: t("The key works, but it has no access to: {models}. Pick from the list.", { models: [...new Set(missing)].join(", ") }) }
          : { kind: "ok", text: t("Connection works. {count} models available.", { count: list.length }) },
      );
    } catch (error) {
      setStatus({ kind: "error", text: (error as Error).message });
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const reply = await postJson<{ settings: PublicSettings }>("/api/settings", {
        ...target,
        ...(provider === "demo" ? defaults("demo") : models),
        exportDir: exportDir.trim() || undefined,
      });
      onSaved(reply.settings);
    } catch (error) {
      setStatus({ kind: "error", text: (error as Error).message });
    }
  };

  const modelField = (name: "designModel" | "editModel", label: string) => (
    <label>
      {label}
      <input className="field" list="kp-models" required value={models[name]} onChange={(e) => setModels({ ...models, [name]: e.target.value })} />
    </label>
  );

  return (
    <Dialog title={t("Settings")} onClose={onClose}>
      <form onSubmit={save} className="form">
        <label>
          {t("Provider")}
          <select className="field" value={provider} onChange={(e) => change(e.target.value as ProviderName)}>
            {PROVIDER_NAMES.map((name) => <option key={name} value={name}>{PROVIDERS[name].label}</option>)}
          </select>
        </label>
        {provider === "custom" && (
          <label>
            {t("Server address")}
            <input className="field" required value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </label>
        )}
        {provider === "claude-code" && (
          <p className="hint">
            {t("Uses the Claude Code sign-in on this computer. No key. Every screen and edit counts against your plan’s usage limits, which you share with your coding. For your own use only.")}
          </p>
        )}
        {provider !== "demo" && (
          <>
            {provider !== "claude-code" && (
              <label>
                {t("API key")}
                <input
                  className="field"
                  type="password"
                  autoComplete="off"
                  value={apiKey}
                  required={info.needsKey && !hasSavedKey}
                  placeholder={hasSavedKey ? (settings.keyHint ? t("Saved, ends in {hint}", { hint: settings.keyHint }) : t("Saved")) : t("Paste your key")}
                  onChange={(e) => setApiKey(e.target.value)}
                />
              </label>
            )}
            {info.keyUrl && (
              <p className="hint">
                {t("Get a key at")} <a href={info.keyUrl} target="_blank" rel="noreferrer">{info.keyUrl}</a>. {t("It is stored in data/settings.json on this computer.")}
              </p>
            )}
            {modelField("designModel", t("Model for new screens"))}
            {modelField("editModel", t("Model for edits"))}
            <datalist id="kp-models">{available.map((m) => <option key={m} value={m} />)}</datalist>
          </>
        )}
        <label>
          {t("Project folder for “Write to folder” (optional)")}
          <input className="field" value={exportDir} placeholder="C:\path\to\your-app\src\components" onChange={(e) => setExportDir(e.target.value)} />
        </label>
        {status && <p role="status" className="hint" style={{ color: status.kind === "error" ? "var(--bad)" : "var(--ok)" }}>{t(status.text)}</p>}
        <div className="form-actions">
          {provider !== "demo" && <button type="button" className="btn" onClick={test} disabled={status?.kind === "busy"}>{t("Test connection")}</button>}
          <button type="submit" className="btn btn-solid">{t("Save")}</button>
        </div>
      </form>
    </Dialog>
  );
}
