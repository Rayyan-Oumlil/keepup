/** The API routes the hosted site answers. Everything else reads or writes the server, so it stays closed. */
const PUBLIC_ROUTES: readonly [method: string, path: RegExp][] = [
  ["POST", /^\/api\/generate$/],
  ["POST", /^\/api\/export$/],
  ["POST", /^\/api\/share$/],
  ["DELETE", /^\/api\/share$/],
  ["GET", /^\/api\/preview$/],
  ["GET", /^\/api\/vendor\/[^/]+$/],
];

export function publicAllows(method: string, pathname: string): boolean {
  if (pathname !== "/api" && !pathname.startsWith("/api/")) return true;
  const asked = method === "HEAD" ? "GET" : method;
  return PUBLIC_ROUTES.some(([allowed, path]) => allowed === asked && path.test(pathname));
}
