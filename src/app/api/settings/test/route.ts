import { listModels } from "@/lib/model/connection";
import { settingsStore } from "@/lib/server/context";
import { fail, readJsonBody } from "@/lib/server/requests";
import { keyFor, settingsInputSchema } from "@/lib/server/settings";

export const runtime = "nodejs";

const schema = settingsInputSchema.pick({ provider: true, apiKey: true, baseUrl: true });

/** Checks a key and lists the models it can use. Nothing is saved. */
export async function POST(request: Request) {
  const body = await readJsonBody(request, 4000);
  if (body instanceof Response) return body;
  const parsed = schema.safeParse(body.json);
  if (!parsed.success) return fail(400, "Check the form.");
  const { provider, baseUrl } = parsed.data;

  const saved = await settingsStore().load().catch(() => null);
  try {
    return Response.json({ models: await listModels({ provider, apiKey: keyFor(saved, parsed.data), baseUrl }) });
  } catch (error) {
    return fail(400, (error as Error).message);
  }
}
