import { strToU8, zipSync } from "fflate";
import { z } from "zod";
import { buildProjectFiles } from "@/lib/export/project";
import { sanitizeSpec } from "@/lib/html/sanitize";
import { fail } from "@/lib/server/context";
import { readJsonBody } from "@/lib/server/requests";
import { specSchema } from "@/lib/spec/schema";
import { isEmptySpec } from "@/lib/spec/types";

export const runtime = "nodejs";

const bodySchema = z.object({ spec: specSchema });

export async function POST(request: Request) {
  const body = await readJsonBody(request, 8_000_000);
  if (body instanceof Response) return body;
  const parsed = bodySchema.safeParse(body.json);
  if (!parsed.success) return fail(400, "Invalid request.");
  const spec = sanitizeSpec(parsed.data.spec);
  if (isEmptySpec(spec)) return fail(400, "There is nothing to export yet.");

  const files = buildProjectFiles(spec);
  const zip = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
  return new Response(new Uint8Array(zip), {
    headers: { "content-type": "application/zip", "content-disposition": 'attachment; filename="keepup-export.zip"' },
  });
}
