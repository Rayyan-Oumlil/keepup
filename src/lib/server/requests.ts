/**
 * Shared checks for the POST routes. Requiring JSON forces a CORS preflight, and
 * the origin check stops other sites from spending the model budget.
 */
export async function readJsonBody(request: Request, maxBytes: number): Promise<{ json: unknown } | Response> {
  const fail = (status: number, error: string) => Response.json({ error }, { status });
  const origin = request.headers.get("origin");
  if (origin && URL.parse(origin)?.host !== request.headers.get("host")) return fail(403, "Cross-site request refused.");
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
