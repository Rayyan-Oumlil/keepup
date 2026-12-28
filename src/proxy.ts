import { NextResponse, type NextRequest } from "next/server";
import { isPublicSite } from "@/lib/publicSite";
import { publicAllows } from "@/lib/server/gate";
import { isLocalHost } from "@/lib/server/host";

export function proxy(request: NextRequest) {
  if (isPublicSite()) {
    if (publicAllows(request.method, request.nextUrl.pathname)) return NextResponse.next();
    return NextResponse.json({ error: "That is not available on this site." }, { status: 403 });
  }
  if (isLocalHost(request.headers.get("host"))) return NextResponse.next();
  return new NextResponse("Keepup only answers on localhost.", { status: 403 });
}
