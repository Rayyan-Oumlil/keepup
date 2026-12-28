import { projectStore } from "@/lib/server/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The home page shows six and offers the rest. */
const LIMIT = 60;

export async function GET() {
  return Response.json({ projects: await projectStore().recent(LIMIT) });
}
