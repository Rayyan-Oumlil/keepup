import { NextResponse, type NextRequest } from "next/server";
import { isLocalHost } from "@/lib/server/host";

export function proxy(request: NextRequest) {
  if (isLocalHost(request.headers.get("host"))) return NextResponse.next();
  return new NextResponse("Keepup only answers on localhost.", { status: 403 });
}
