import { afterEach, describe, expect, it, vi } from "vitest";
import { demoReply } from "@/lib/model/demo";
import { buildSystemPrompt, buildUserPrompt } from "@/lib/model/prompt";
import { explain, modelFor, replySource } from "@/lib/model/source";
import { tierFor } from "@/lib/model/tier";
import { PROVIDERS, type ProviderName } from "@/lib/model/providers";
import type { Settings } from "@/lib/server/settings";
import { EMPTY_SPEC } from "@/lib/spec/types";
import { build, findKey } from "./helpers";

const TEXT = "<main><h1>Hi</h1></main>";
const page = build('<main><h1 class="text-4xl">Pricing</h1></main>');
const heading = findKey(page, "h1");
const create = { utterance: "a form", spec: EMPTY_SPEC, scope: null };
const edit = { utterance: "make it calmer", spec: page, scope: heading };
const PICTURE = [{ mediaType: "image/png" as const, data: "aGVsbG8=" }];

const settings = (provider: ProviderName, extra: Partial<Settings> = {}): Settings => ({
  provider,
  apiKey: "test-key",
  designModel: PROVIDERS[provider].designModel,
  editModel: PROVIDERS[provider].editModel,
  ...extra,
});

const sse = (events: object[]) =>
  new Response(
    events.map((e) => `${"type" in e ? `event: ${(e as { type: string }).type}\n` : ""}data: ${JSON.stringify(e)}\n\n`).join(""),
    { headers: { "content-type": "text/event-stream" } },
  );

const anthropicReply = (stopReason = "end_turn") => () =>
  sse([
    { type: "message_start", message: { id: "m", type: "message", role: "assistant", model: "x", content: [], usage: { input_tokens: 1, output_tokens: 0 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: TEXT } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: stopReason }, usage: { output_tokens: 1 } },
    { type: "message_stop" },
  ]);

const chatReply = () =>
  sse([
    { id: "c", object: "chat.completion.chunk", created: 0, model: "x", choices: [{ index: 0, delta: { role: "assistant", content: TEXT }, finish_reason: null }] },
    { id: "c", object: "chat.completion.chunk", created: 0, model: "x", choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
  ]);

function stubNetwork(reply: () => Response) {
  const calls: { url: string; headers: Headers; body: Record<string, any> }[] = [];
  vi.stubGlobal("fetch", async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) });
    return reply();
  });
  return calls;
}

async function collect(config: Settings, request: Parameters<typeof replySource>[1] = create) {
  let text = "";
  for await (const part of replySource(config, request, new AbortController().signal)) text += part;
  return text;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("choosing a model", () => {
  it("uses the design model for a new screen and the edit model for changes to it", () => {
    expect(tierFor(create)).toBe("design");
    expect(tierFor(edit)).toBe("edit");
    expect(tierFor({ ...edit, scope: null, utterance: "add a footer" })).toBe("edit");
    expect(tierFor({ ...edit, images: PICTURE })).toBe("design");
    expect(modelFor(settings("anthropic"), create)).toBe("claude-opus-5-6");
    expect(modelFor(settings("anthropic"), edit)).toBe("claude-haiku-5-5");
  });
});

describe("live model adapters", () => {
  it("asks Claude for low effort with server-side fallbacks and caches the system prompt", async () => {
    const calls = stubNetwork(anthropicReply());
    expect(await collect(settings("anthropic"))).toBe(TEXT);
    expect(calls[0].body).toMatchObject({ model: "claude-opus-5-6", stream: true, fallbacks: "default", output_config: { effort: "low" } });
    // The SDK sends adaptive thinking with its block binding, and the matching beta.
    expect(calls[0].body.thinking).toMatchObject({ type: "adaptive" });
    expect(calls[0].headers.get("anthropic-beta")).toContain("server-side-fallback");
    expect(calls[0].body.system[0].cache_control).toEqual({ type: "ephemeral" });
  });

  it("turns thinking off on the edit model", async () => {
    const calls = stubNetwork(anthropicReply());
    await collect(settings("anthropic"), edit);
    expect(calls[0].body).toMatchObject({ model: "claude-haiku-5-5", thinking: { type: "disabled" } });
    expect(calls[0].body.fallbacks).toBeUndefined();
  });

  it("sends reference pictures to the model", async () => {
    const calls = stubNetwork(anthropicReply());
    await collect(settings("anthropic"), { ...create, images: PICTURE });
    expect(calls[0].body.messages[0].content[0]).toMatchObject({ type: "image", source: { type: "base64", media_type: "image/png" } });
  });

  it.each([
    ["groq", "api.groq.com"],
    ["cerebras", "api.cerebras.ai"],
    ["openrouter", "openrouter.ai"],
    ["google", "generativelanguage.googleapis.com"],
  ] as const)("streams from %s", async (provider, host) => {
    const calls = stubNetwork(chatReply);
    expect(await collect(settings(provider))).toBe(TEXT);
    expect(calls[0].url).toContain(host);
  });

  it("uses the server address of a compatible server, without a key", async () => {
    const calls = stubNetwork(chatReply);
    const local = settings("custom", { apiKey: "", baseUrl: "http://127.0.0.1:11434/v1", designModel: "llama", editModel: "llama" });
    expect(await collect(local)).toBe(TEXT);
    expect(calls[0].url).toBe("http://127.0.0.1:11434/v1/chat/completions");
    expect(calls[0].headers.get("authorization")).toBeNull();
  });

  it("says when a model cannot read pictures, without calling it", async () => {
    const calls = stubNetwork(chatReply);
    expect(await collect(settings("groq"), { ...create, images: PICTURE })).toContain("cannot read images");
    expect(calls).toHaveLength(0);
  });

  it("turns a provider failure into a readable error that hides the provider's reply", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubNetwork(() => new Response(JSON.stringify({ type: "error", error: { type: "authentication_error", message: "secret detail" } }), { status: 401 }));
    const text = await collect(settings("anthropic"));
    expect(text).toContain("rejected the API key");
    expect(text).not.toContain("secret detail");
  });

  it("says when the reply was cut off or declined", async () => {
    stubNetwork(anthropicReply("max_tokens"));
    expect(await collect(settings("anthropic"))).toContain("cut off");
    stubNetwork(anthropicReply("refusal"));
    expect(await collect(settings("anthropic"))).toContain("declined");
  });

  it("explains other statuses", () => {
    expect(explain(new Error("x"))).toContain("server log");
  });
});

describe("prompts", () => {
  it("is the same every time, so providers can cache it", () => {
    expect(buildSystemPrompt()).toBe(buildSystemPrompt());
  });

  it("shows the screen with ids, the selection, the theme and the feedback", () => {
    const prompt = buildUserPrompt({ ...edit, feedback: "bad" });
    expect(prompt).toContain(`data-k="${heading}"`);
    expect(prompt).toContain(`SELECTED element: data-k="${heading}"`);
    expect(prompt).toContain("Theme: theme=paper");
    expect(prompt).toContain("rejected: bad");
    expect(prompt.endsWith("Request: make it calmer")).toBe(true);
  });

  it("asks for a new design on an empty screen, following any picture", () => {
    const prompt = buildUserPrompt({ ...create, images: PICTURE });
    expect(prompt).toContain("The screen is empty");
    expect(prompt).toContain("visual reference");
  });
});

describe("demo model", () => {
  const say = (utterance: string, spec = page) => demoReply({ utterance, spec, scope: null });

  it("draws its screens and applies its few known changes", () => {
    expect(say("a pricing page", EMPTY_SPEC)).toContain("Simple pricing");
    expect(say("something unusual", EMPTY_SPEC)).toContain("data-section");
    expect(say("add testimonials")).toContain('mode="append"');
    expect(say("make it green")).toContain("kp-theme primary");
    expect(say("go dark")).toContain('theme="ink"');
    expect(say("show a dashboard")).toContain("<kp-page>");
    expect(say("translate it")).toContain("Add an API key");
  });
});
