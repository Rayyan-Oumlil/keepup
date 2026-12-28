import { z } from "zod";
import { fail, projectStore } from "@/lib/server/context";
import { readJsonBody } from "@/lib/server/requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ name: z.string().trim().min(1).max(80) });

export async function GET() {
  return Response.json({ projects: await projectStore().list() });
}

export async function POST(request: Request) {
  const body = await readJsonBody(request, 2000);
  if (body instanceof Response) return body;
  const parsed = schema.safeParse(body.json);
  if (!parsed.success) return fail(400, "Give the project a name.");
  return Response.json({ project: await projectStore().create(parsed.data.name) });
}
