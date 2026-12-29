import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { APICallError, streamText, type ModelMessage } from "ai";
import { isPublicSite } from "@/lib/publicSite";
import type { Settings } from "@/lib/server/settings";
import type { GenerateRequest } from "@/lib/session/request";
import { cleanReply, failureChunk } from "@/lib/session/wire";
import { askClaude } from "./claude";
import { ClaudeCodeError } from "./claude/error";
import { BASE_URLS } from "./connection";
import { demoChunks } from "./demo";
import { buildSystemPrompt, buildUserPrompt } from "./prompt";
import { acceptsImages, reasoningOptions } from "./reasoning";
import { MAX_OUTPUT, tierFor } from "./tier";

const DEMO_DELAY_MS = 25;
export const modelFor = (settings: Settings, request: GenerateRequest): string =>
  tierFor(request) === "design" ? settings.designModel : settings.editModel;

function languageModel({ provider, apiKey, baseUrl }: Settings, modelId: string) {
  switch (provider) {
    case "anthropic":
      return createAnthropic({ apiKey })(modelId);
    case "openai":
      return createOpenAI({ apiKey })(modelId);
    case "custom":
      if (!baseUrl) throw new Error("No server address is set for the compatible provider.");
      return createOpenAICompatible({ name: provider, apiKey: apiKey || undefined, baseURL: baseUrl })(modelId);
    case "demo":
    case "claude-code":
      throw new Error(`The ${provider} provider is not called through an API.`);
    default:
      return createOpenAICompatible({ name: provider, apiKey, baseURL: BASE_URLS[provider] })(modelId);
  }
}

function userMessage(request: GenerateRequest): ModelMessage {
  const text = { type: "text" as const, text: buildUserPrompt(request) };
  const images = (request.images ?? []).map(({ mediaType, data }) => ({ type: "file" as const, mediaType, data }));
  return { role: "user", content: [...images, text] };
}

const TO_VISITOR = "Keepup could not draw this. Try again in a moment.";

/** Why a call failed, in words the reader can act on. The provider's own body is never shown. */
export function explain(error: unknown, visitor = isPublicSite()): string {
  if (visitor) return (error instanceof ClaudeCodeError && error.visitor) || TO_VISITOR;
  if (error instanceof ClaudeCodeError) return error.message;
  const status = APICallError.isInstance(error) ? error.statusCode : undefined;
  if (status === 401 || status === 403) return "The provider rejected the API key. Check it in Settings.";
  if (status === 404) return "The provider does not know this model. Pick another in Settings.";
  if (status === 429) return "The provider rate limit or credit limit was hit. Wait a moment or check your plan.";
  if (status === 413) return "The request was too large for this model.";
  if (status && status >= 500) return "The provider is having trouble. Try again.";
  if (status === 400) return "The provider refused the request. The model may not support it; see the server log.";
  return "The model request failed. See the server log.";
}

/** The same prompt, sent through your own Claude Code sign-in instead of an API key. */
async function* claudeSource(settings: Settings, request: GenerateRequest, signal: AbortSignal) {
  const images = (request.images ?? []).map(({ mediaType, data }) => ({
    type: "image" as const,
    source: { type: "base64" as const, media_type: mediaType, data },
  }));
  const reply = askClaude({
    model: modelFor(settings, request),
    maxOutput: MAX_OUTPUT,
    content: [...images, { type: "text", text: buildUserPrompt(request) }],
    signal,
  });
  for await (const chunk of reply) yield cleanReply(chunk);
}

async function* liveSource(settings: Settings, request: GenerateRequest, signal: AbortSignal) {
  const modelId = modelFor(settings, request);
  if (request.images?.length && !acceptsImages(settings.provider, modelId)) {
    yield failureChunk(`${modelId} cannot read images. Choose another model in Settings.`);
    return;
  }
  const result = streamText({
    model: languageModel(settings, modelId),
    providerOptions: reasoningOptions(settings.provider, modelId),
    instructions: {
      role: "system",
      content: buildSystemPrompt(),
      providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } },
    },
    messages: [userMessage(request)],
    abortSignal: signal,
    maxOutputTokens: MAX_OUTPUT,
    onError: () => {},
  });
  // `textStream` swallows provider errors, so read the full stream.
  for await (const part of result.stream) {
    if (part.type === "text-delta") yield cleanReply(part.text);
    else if (part.type === "error") throw part.error;
    else if (part.type === "finish" && part.finishReason === "length") {
      yield failureChunk("The reply hit the length limit and was cut off.");
    } else if (part.type === "finish" && part.finishReason === "content-filter") {
      yield failureChunk("The model declined this request.");
    }
  }
}

async function* demoSource(request: GenerateRequest, signal: AbortSignal) {
  for (const chunk of demoChunks(request)) {
    await new Promise((resolve) => setTimeout(resolve, DEMO_DELAY_MS));
    if (signal.aborted) return;
    yield chunk;
  }
}

/** The reply as text chunks. A failure ends the stream with a readable message. */
export async function* replySource(settings: Settings, request: GenerateRequest, signal: AbortSignal) {
  try {
    if (settings.provider === "demo") yield* demoSource(request, signal);
    else if (settings.provider === "claude-code") yield* claudeSource(settings, request, signal);
    else yield* liveSource(settings, request, signal);
  } catch (error) {
    if (signal.aborted) return;
    console.error("model stream failed", error);
    yield failureChunk(explain(error));
  }
}
