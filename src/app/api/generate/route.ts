import { isPublicSite } from "@/lib/publicSite";
import { PROVIDERS } from "@/lib/model/providers";
import { modelFor, replySource } from "@/lib/model/source";
import { tierFor } from "@/lib/model/tier";
import { generationsLeft, giveBackGeneration, takeGeneration } from "@/lib/server/account";
import { forwardGeneration } from "@/lib/server/forward";
import { settingsStore } from "@/lib/server/context";
import { createLimiter } from "@/lib/server/limits";
import { fail, readJsonBody } from "@/lib/server/requests";
import { generateRequestSchema, MAX_BODY_BYTES } from "@/lib/session/request";
import { hasFailure, LEFT_HEADER } from "@/lib/session/wire";

export const runtime = "nodejs";
/** A long screen can take minutes to stream. */
export const maxDuration = 300;

/** A guard against a runaway loop spending the key, not an access control. */
const limiter = createLimiter({
  perMinute: Number(process.env.RATE_LIMIT_PER_MINUTE) || 60,
  perDay: Number(process.env.RATE_LIMIT_PER_DAY) || 1000,
});

export async function POST(request: Request) {
  const backend = process.env.KEEPUP_BACKEND_URL;
  if (backend) return forwardGeneration(request, backend);

  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (body instanceof Response) return body;
  const parsed = generateRequestSchema.safeParse(body.json);
  if (!parsed.success) return fail(400, "Invalid request.");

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
    const refused = await takeGeneration(request);
    if (refused) return refused;
  }
  const left = isPublicSite() ? await generationsLeft(request) : null;

  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());
  const encoder = new TextEncoder();
  const source = replySource(settings, parsed.data, abort.signal);
  const model = modelFor(settings, parsed.data);
  const started = Date.now();
  let firstChunkMs: number | null = null;
  let failed = false;

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await source.next();
      if (done) {
        if (failed && isPublicSite()) await giveBackGeneration(request);
        console.info(JSON.stringify({ event: "generate", model, tier: tierFor(parsed.data), firstChunkMs, totalMs: Date.now() - started }));
        controller.close();
      } else {
        failed ||= hasFailure(value);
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
      ...(left === null ? {} : { [LEFT_HEADER]: String(left) }),
      "x-keepup-model": model.replace(/[^\x20-\x7e]/g, ""),
    },
  });
}
