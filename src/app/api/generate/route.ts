import { isPublicSite } from "@/lib/publicSite";
import { PROVIDERS } from "@/lib/model/providers";
import { modelFor, replySource } from "@/lib/model/source";
import { tierFor } from "@/lib/model/tier";
import { signInNeeded, takeGeneration } from "@/lib/server/account";
import { settingsStore } from "@/lib/server/context";
import { createLimiter } from "@/lib/server/limits";
import { fail, readJsonBody } from "@/lib/server/requests";
import { generateRequestSchema, MAX_BODY_BYTES } from "@/lib/session/request";

export const runtime = "nodejs";
/** A long screen can take minutes to stream. */
export const maxDuration = 300;

/** A guard against a runaway loop spending the key, not an access control. */
const limiter = createLimiter({
  perMinute: Number(process.env.RATE_LIMIT_PER_MINUTE) || 60,
  perDay: Number(process.env.RATE_LIMIT_PER_DAY) || 1000,
});

export async function POST(request: Request) {
  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (body instanceof Response) return body;
  const parsed = generateRequestSchema.safeParse(body.json);
  if (!parsed.success) return fail(400, "Invalid request.");

  const authorization = request.headers.get("authorization");
  if (isPublicSite() && !authorization?.startsWith("Bearer ")) return signInNeeded();

  const settings = await settingsStore().load().catch((error: Error) => error);
  if (settings instanceof Error) return fail(500, settings.message);
  if (!settings) return fail(400, "No model is set up yet. Open Settings.");
  if (PROVIDERS[settings.provider].needsKey && !settings.apiKey) {
    return fail(400, isPublicSite() ? "This site is not connected to a model yet." : "No API key is saved for this provider. Open Settings.");
  }

  if (settings.provider !== "demo") {
    const take = limiter.take("local");
    if (!take.ok) return fail(429, take.reason);
  }

  // Counted last, so a request that could not have been answered costs the user nothing.
  if (isPublicSite()) {
    const refused = await takeGeneration(authorization!);
    if (refused) return refused;
  }

  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());
  const encoder = new TextEncoder();
  const source = replySource(settings, parsed.data, abort.signal);
  const model = modelFor(settings, parsed.data);
  const started = Date.now();
  let firstChunkMs: number | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await source.next();
      if (done) {
        console.info(JSON.stringify({ event: "generate", model, tier: tierFor(parsed.data), firstChunkMs, totalMs: Date.now() - started }));
        controller.close();
      } else {
        firstChunkMs ??= Date.now() - started;
        controller.enqueue(encoder.encode(value));
      }
    },
    cancel: () => abort.abort(),
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-keepup-model": model.replace(/[^\x20-\x7e]/g, ""),
    },
  });
}
