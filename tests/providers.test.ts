import { describe, expect, it } from "vitest";
import { listModels } from "@/lib/model/connection";
import { acceptsImages, reasoningOptions } from "@/lib/model/reasoning";

describe("reasoning options", () => {
  it("never tries to disable thinking on Claude models that reject it", () => {
    for (const id of ["claude-opus-5-6", "claude-sonnet-5-6", "claude-opus-5-5", "claude-fable-5-2"]) {
      const { anthropic } = reasoningOptions("anthropic", id);
      expect(anthropic).not.toHaveProperty("thinking");
      expect(anthropic).toMatchObject({ effort: "low" });
    }
  });

  it("turns thinking off on the fast Claude model", () => {
    expect(reasoningOptions("anthropic", "claude-haiku-5-5").anthropic).toMatchObject({ thinking: { type: "disabled" } });
  });

  it("asks for server-side fallbacks only on the models that take them", () => {
    expect(reasoningOptions("anthropic", "claude-opus-5-6").anthropic).toMatchObject({ fallbacks: "default" });
    expect(reasoningOptions("anthropic", "claude-haiku-5-5").anthropic).not.toHaveProperty("fallbacks");
  });

  it("uses `none` only where the model accepts it", () => {
    expect(reasoningOptions("openai", "gpt-6-luna").openai).toEqual({ reasoningEffort: "none" });
    expect(reasoningOptions("openai", "gpt-6.2-sol").openai).toEqual({ reasoningEffort: "low" });
    expect(reasoningOptions("groq", "qwen/qwen3.8-27b").groq).toEqual({ reasoningEffort: "none" });
    expect(reasoningOptions("cerebras", "gpt-oss-120b").cerebras).toEqual({ reasoningEffort: "low" });
  });

  it("sends nothing to an unknown compatible server", () => {
    expect(reasoningOptions("custom", "llama")).toEqual({});
  });

  it("knows which models cannot read images", () => {
    expect(acceptsImages("groq", "openai/gpt-oss-120b")).toBe(false);
    expect(acceptsImages("cerebras", "gpt-oss-120b")).toBe(false);
    expect(acceptsImages("anthropic", "claude-haiku-5-5")).toBe(true);
    expect(acceptsImages("cerebras", "qwen-3.8-27b")).toBe(true);
  });
});

describe("listModels", () => {
  const reply = (body: unknown, status = 200) => async () => Response.json(body, { status });

  it("sends the Anthropic headers and returns ids", async () => {
    let seen: { url: string; headers: Headers } | undefined;
    const ids = await listModels({ provider: "anthropic", apiKey: "k" }, async (url, init) => {
      seen = { url: String(url), headers: new Headers(init?.headers) };
      return Response.json({ data: [{ id: "claude-haiku-5-5" }] });
    });
    expect(ids).toEqual(["claude-haiku-5-5"]);
    expect(seen?.url).toContain("api.anthropic.com/v1/models");
    expect(seen?.headers.get("x-api-key")).toBe("k");
  });

  it("strips the prefix Google puts on names", async () => {
    const ids = await listModels({ provider: "google", apiKey: "k" }, reply({ models: [{ name: "models/gemini-x" }] }));
    expect(ids).toEqual(["gemini-x"]);
  });

  it("says plainly that a key was rejected, without echoing it", async () => {
    const call = listModels({ provider: "openai", apiKey: "sk-secret" }, reply({ error: "sk-secret bad" }, 401));
    await expect(call).rejects.toThrow("The provider rejected this API key.");
  });

  it("checks OpenRouter with the key endpoint, since its model list is public", async () => {
    const urls: string[] = [];
    await listModels({ provider: "openrouter", apiKey: "k" }, async (url) => {
      urls.push(String(url));
      return Response.json({ data: [] });
    });
    expect(urls[0]).toContain("/api/v1/key");
  });

  it("uses the configured address for a compatible server", async () => {
    let url = "";
    await listModels({ provider: "custom", apiKey: "", baseUrl: "http://127.0.0.1:11434/v1/" }, async (u) => {
      url = String(u);
      return Response.json({ data: [] });
    });
    expect(url).toBe("http://127.0.0.1:11434/v1/models");
  });
});
