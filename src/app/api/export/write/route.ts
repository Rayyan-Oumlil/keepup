import { z } from "zod";
import { writeIntoFolder } from "@/lib/export/write";
import { sanitizeSpec } from "@/lib/html/sanitize";
import { fail, settingsStore } from "@/lib/server/context";
import { readJsonBody } from "@/lib/server/requests";
import { specSchema } from "@/lib/spec/schema";
import { isEmptySpec } from "@/lib/spec/types";

export const runtime = "nodejs";

/** The folder is taken from saved settings only, never from this request. */
const bodySchema = z.object({
  spec: specSchema,
  name: z.string().min(1).max(80),
  projectId: z.string().regex(/^[a-z0-9-]{1,40}$/),
});

export async function POST(request: Request) {
  const body = await readJsonBody(request, 8_000_000);
  if (body instanceof Response) return body;
  const parsed = bodySchema.safeParse(body.json);
  if (!parsed.success) return fail(400, "Invalid request.");
  const spec = sanitizeSpec(parsed.data.spec);
  if (isEmptySpec(spec)) return fail(400, "There is nothing to write yet.");

  const settings = await settingsStore().load().catch(() => null);
  if (!settings?.exportDir) return fail(400, "Set the project folder in Settings first.");
  try {
    return Response.json(await writeIntoFolder(settings.exportDir, parsed.data.name, spec, parsed.data.projectId));
  } catch (error) {
    return fail(400, (error as Error).message);
  }
}
