import { z } from "zod";
import { writeIntoFolder } from "@/lib/export/write";
import { settingsStore } from "@/lib/server/context";
import { PROJECT_ID, projectName } from "@/lib/server/projects";
import { fail, readScreen } from "@/lib/server/requests";
import { specSchema } from "@/lib/spec/schema";

export const runtime = "nodejs";

/** The folder is taken from saved settings only, never from this request. */
const bodySchema = z.object({ spec: specSchema, name: projectName, projectId: z.string().regex(PROJECT_ID) });

export async function POST(request: Request) {
  const body = await readScreen(request, bodySchema, "There is nothing to write yet.");
  if (body instanceof Response) return body;

  const settings = await settingsStore().load().catch(() => null);
  if (!settings?.exportDir) return fail(400, "Set the project folder in Settings first.");
  try {
    return Response.json(await writeIntoFolder(settings.exportDir, body.name, body.spec, body.projectId));
  } catch (error) {
    return fail(400, (error as Error).message);
  }
}
