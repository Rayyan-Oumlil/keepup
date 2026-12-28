import { crossSite, fail, projectStore } from "@/lib/server/context";
import { projectUpdateSchema, StaleWrite } from "@/lib/server/projects";
import { readJsonBody } from "@/lib/server/requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PROJECT_BYTES = 40_000_000;
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const project = await projectStore().get((await params).id);
  return project ? Response.json({ project }) : fail(404, "No such project.");
}

export async function PUT(request: Request, { params }: Context) {
  const body = await readJsonBody(request, MAX_PROJECT_BYTES);
  if (body instanceof Response) return body;
  const parsed = projectUpdateSchema.safeParse(body.json);
  if (!parsed.success) return fail(400, "That project data is not valid.");
  try {
    const project = await projectStore().save((await params).id, parsed.data);
    return project ? Response.json({ ok: true, revision: project.revision }) : fail(404, "No such project.");
  } catch (error) {
    if (error instanceof StaleWrite) return fail(409, error.message);
    throw error;
  }
}

export async function DELETE(request: Request, { params }: Context) {
  if (crossSite(request)) return fail(403, "Cross-site request refused.");
  const { id } = await params;
  if (!(await projectStore().get(id))) return fail(404, "No such project.");
  await projectStore().remove(id);
  return Response.json({ ok: true });
}
