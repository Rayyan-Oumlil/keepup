import { LEFT_HEADER } from "@/lib/session/wire";

/**
 * The website can leave the model to a second Keepup server (KEEPUP_BACKEND_URL).
 * The visitor's address travels with the request, signed with the shared guest secret,
 * so the daily limits still count each visitor separately.
 */
export async function forwardGeneration(request: Request, backend: string): Promise<Response> {
  const headers = new Headers({ "content-type": "application/json", "accept-encoding": "identity" });
  const authorization = request.headers.get("authorization");
  if (authorization) headers.set("authorization", authorization);
  headers.set("x-keepup-proxy", process.env.KEEPUP_GUEST_SECRET ?? "");
  headers.set("x-keepup-visitor", request.headers.get("x-real-ip") ?? "unknown");

  const reply = await fetch(`${backend}/api/generate`, {
    method: "POST",
    headers,
    body: await request.text(),
    signal: request.signal,
  });
  const left = reply.headers.get(LEFT_HEADER);
  return new Response(reply.body, {
    status: reply.status,
    headers: {
      "content-type": reply.headers.get("content-type") ?? "application/json",
      "cache-control": "no-store",
      ...(left === null ? {} : { [LEFT_HEADER]: left }),
    },
  });
}
