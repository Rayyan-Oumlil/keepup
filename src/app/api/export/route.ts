import { strToU8, zipSync } from "fflate";
import { z } from "zod";
import { buildProjectFiles } from "@/lib/export/project";
import { readScreen } from "@/lib/server/requests";
import { specSchema } from "@/lib/spec/schema";

export const runtime = "nodejs";

const bodySchema = z.object({ spec: specSchema });

export async function POST(request: Request) {
  const body = await readScreen(request, bodySchema, "There is nothing to export yet.");
  if (body instanceof Response) return body;

  const files = buildProjectFiles(body.spec);
  const zip = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
  return new Response(new Uint8Array(zip), {
    headers: { "content-type": "application/zip", "content-disposition": 'attachment; filename="keepup-export.zip"' },
  });
}
