const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * The server holds an API key and writes files, so it only answers to loopback
 * names. A website that points its own domain at 127.0.0.1 is refused.
 */
export function isLocalHost(host: string | null): boolean {
  if (!host) return false;
  return LOOPBACK.has(host.toLowerCase().replace(/:\d+$/, ""));
}
