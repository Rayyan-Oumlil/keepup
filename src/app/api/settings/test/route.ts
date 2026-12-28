import { z } from "zod";
import { listModels } from "@/lib/model/connection";
import { PROVIDER_NAMES } from "@/lib/model/providers";
import { fail, settingsStore } from "@/lib/server/context";
import { readJsonBody } from "@/lib/server/requests";

export const runtime = "nodejs";

const schema = z.object({
  provider: z.enum(PROVIDER_NAMES),
  apiKey: z.string().trim().max(500).optional(),
  baseUrl: z.url({ protocol: /^https?$/ }).max(300).optional(),
});

/** Checks a key and lists the models it can use. Nothing is saved. */
export async function POST(request: Request) {
  const body = await readJsonBody(request, 4000);
  if (body instanceof Response) return body;
  const parsed = schema.safeParse(body.json);
  if (!parsed.success) return fail(400, "Check the form.");
  const { provider, baseUrl } = parsed.data;

  const saved = await settingsStore().load().catch(() => null);
  // The saved key is only reused for the provider and address it was saved for.
  const sameTarget = saved?.provider === provider && saved.baseUrl === baseUrl;
  const apiKey = parsed.data.apiKey || (sameTarget ? saved.apiKey : "");
  try {
    return Response.json({ models: await listModels({ provider, apiKey, baseUrl }) });
  } catch (error) {
    return fail(400, (error as Error).message);
  }
}
