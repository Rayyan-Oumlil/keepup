/** What every route checks before doing anything with a request. */
import type { z } from "zod";
import { sanitizeSpec } from "@/lib/html/sanitize";
import { isEmptySpec, type Spec } from "@/lib/spec/types";

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Browsers send Origin on writes; a mismatch means another site is driving the request. */
export function crossSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && URL.parse(origin)?.host !== request.headers.get("host");
}

/**
 * Requiring JSON forces a CORS preflight, and the origin check stops other sites
 * from spending the model budget.
 */
export async function readJsonBody(request: Request, maxBytes: number): Promise<{ json: unknown } | Response> {
  if (crossSite(request)) return fail(403, "Cross-site request refused.");
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail(415, "Send JSON.");
  if (Number(request.headers.get("content-length")) > maxBytes) return fail(413, "This screen is too large.");

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > maxBytes) return fail(413, "This screen is too large.");
  try {
    return { json: JSON.parse(raw) };
  } catch {
    return fail(400, "Body is not valid JSON.");
  }
}

/** A body that carries a screen: checked against `schema`, then cleaned. An empty screen is refused. */
export async function readScreen<T extends { spec: Spec }>(
  request: Request,
  schema: z.ZodType<T>,
  nothing: string,
): Promise<T | Response> {
  const body = await readJsonBody(request, 8_000_000);
  if (body instanceof Response) return body;
  const parsed = schema.safeParse(body.json);
  if (!parsed.success) return fail(400, "Invalid request.");
  const spec = sanitizeSpec(parsed.data.spec);
  return isEmptySpec(spec) ? fail(400, nothing) : { ...parsed.data, spec };
}
