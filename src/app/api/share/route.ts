import { isPublicSite } from "@/lib/publicSite";
import { fail, readJsonBody, readScreen } from "@/lib/server/requests";
import { removeShare, saveShare, shareRefSchema, shareSchema } from "@/lib/server/shares";

export const runtime = "nodejs";

const LOCAL_ONLY = "Links are made on the hosted site.";

function broken(error: unknown): Response {
  console.error(error);
  return fail(503, "The link could not be changed. Try again in a moment.");
}

export async function POST(request: Request) {
  if (!isPublicSite()) return fail(404, LOCAL_ONLY);
  const body = await readScreen(request, shareSchema, "There is nothing to share yet.");
  if (body instanceof Response) return body;
  if (JSON.stringify(body.spec).length > 1_800_000) return fail(413, "This screen is too large to share.");
  try {
    const share = await saveShare(request, body, body.share);
    return share ? Response.json({ share }) : fail(429, "You have made too many links today. Come back tomorrow.");
  } catch (error) {
    return broken(error);
  }
}

export async function DELETE(request: Request) {
  if (!isPublicSite()) return fail(404, LOCAL_ONLY);
  const body = await readJsonBody(request, 1000);
  if (body instanceof Response) return body;
  const parsed = shareRefSchema.safeParse(body.json);
  if (!parsed.success) return fail(400, "Invalid request.");
  try {
    await removeShare(parsed.data);
    return Response.json({ ok: true });
  } catch (error) {
    return broken(error);
  }
}
