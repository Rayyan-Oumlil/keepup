import { warmClaude } from "@/lib/model/claude";
import { fail, settingsStore } from "@/lib/server/context";
import { readJsonBody } from "@/lib/server/requests";
import { publicSettings, settingsInputSchema } from "@/lib/server/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await settingsStore().load();
    return Response.json({ settings: settings && publicSettings(settings) });
  } catch (error) {
    console.error(error);
    return fail(500, (error as Error).message);
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request, 4000);
  if (body instanceof Response) return body;
  const parsed = settingsInputSchema.safeParse(body.json);
  if (!parsed.success) return fail(400, `Check the ${parsed.error.issues[0].path.join(".") || "settings"} field.`);
  try {
    const saved = await settingsStore().save(parsed.data);
    if (saved.provider === "claude-code") warmClaude(saved);
    return Response.json({ settings: publicSettings(saved) });
  } catch (error) {
    return fail(400, (error as Error).message);
  }
}
