"use client";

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
    setStatus({ kind: "busy", text: "Checking…" });
    try {
      const { models: list } = await postJson<{ models: string[] }>("/api/settings/test", target);
      setAvailable(list);
      const missing = Object.values(models).filter((m) => list.length && !list.includes(m));
      setStatus(
        missing.length
          ? { kind: "error", text: `The key works, but it has no access to: ${[...new Set(missing)].join(", ")}. Pick from the list.` }
          : { kind: "ok", text: `Connection works. ${list.length} models available.` },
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
    <Dialog title="Settings" onClose={onClose}>
      <form onSubmit={save} className="form">
        <label>
          Provider
          <select className="field" value={provider} onChange={(e) => change(e.target.value as ProviderName)}>
            {PROVIDER_NAMES.map((name) => <option key={name} value={name}>{PROVIDERS[name].label}</option>)}
          </select>
        </label>
        {provider === "custom" && (
          <label>
            Server address
            <input className="field" required value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </label>
        )}
        {provider === "claude-code" && (
          <p className="hint">
            Uses the Claude Code sign-in on this computer. No key. Every screen and edit counts against your plan’s usage
            limits, which you share with your coding. For your own use only.
          </p>
        )}
        {provider !== "demo" && (
          <>
            {provider !== "claude-code" && (
              <label>
                API key
                <input
                  className="field"
                  type="password"
                  autoComplete="off"
                  value={apiKey}
                  required={info.needsKey && !hasSavedKey}
                  placeholder={hasSavedKey ? `Saved${settings.keyHint ? `, ends in ${settings.keyHint}` : ""}` : "Paste your key"}
                  onChange={(e) => setApiKey(e.target.value)}
                />
              </label>
            )}
            {info.keyUrl && (
              <p className="hint">
                Get a key at <a href={info.keyUrl} target="_blank" rel="noreferrer">{info.keyUrl}</a>. It is stored in data/settings.json on this computer.
              </p>
            )}
            {modelField("designModel", "Model for new screens")}
            {modelField("editModel", "Model for edits")}
            <datalist id="kp-models">{available.map((m) => <option key={m} value={m} />)}</datalist>
          </>
        )}
        <label>
          Project folder for “Write to folder” (optional)
          <input className="field" value={exportDir} placeholder="C:\path\to\your-app\src\components" onChange={(e) => setExportDir(e.target.value)} />
        </label>
        {status && <p role="status" className="hint" style={{ color: status.kind === "error" ? "var(--bad)" : "var(--ok)" }}>{status.text}</p>}
        <div className="form-actions">
          {provider !== "demo" && <button type="button" className="btn" onClick={test} disabled={status?.kind === "busy"}>Test connection</button>}
          <button type="submit" className="btn btn-solid">Save</button>
        </div>
      </form>
    </Dialog>
  );
}
