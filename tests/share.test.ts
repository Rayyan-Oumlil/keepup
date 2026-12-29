import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, POST } from "@/app/api/share/route";
import { publicAllows } from "@/lib/server/gate";
import { readShare } from "@/lib/server/shares";
import { build } from "./helpers";

type Row = { key: string; name: string; spec: unknown };
const rows = new Map<string, Row>();
let full = false;

beforeEach(() => {
  rows.clear();
  full = false;
  vi.stubEnv("NEXT_PUBLIC_KEEPUP_PUBLIC", "1");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "key");
  vi.stubEnv("KEEPUP_GUEST_SECRET", "s");
  vi.stubGlobal("fetch", async (url: string | URL, init: RequestInit) => {
    const { share_id: id, key_hash: key, name, spec } = JSON.parse(String(init.body));
    const row = rows.get(id);
    const own = row?.key === key;
    switch (String(url).split("/rpc/")[1]) {
      case "create_share":
        if (full) return Response.json("limit");
        rows.set(id, { key, name, spec });
        return Response.json("ok");
      case "update_share":
        if (own) rows.set(id, { key, name, spec });
        return Response.json(own);
      case "remove_share":
        if (own) rows.delete(id);
        return Response.json(own);
      default:
        return Response.json(row ? { name: row.name, spec: row.spec } : null);
    }
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const ask = (method: string, data: unknown) =>
  new Request("https://site.test/api/share", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
const spec = build("<main><h1>Hello</h1></main>");
const make = async (data: object = {}) => (await (await POST(ask("POST", { name: "Mine", spec, ...data }))).json()).share;

describe("a view-only link", () => {
  it("shows the screen, and keeps its address when updated", async () => {
    const share = await make();
    expect((await readShare(share.id))?.name).toBe("Mine");
    expect(await make({ name: "Newer", share })).toEqual(share);
    expect((await readShare(share.id))?.name).toBe("Newer");
  });

  it("cannot be changed or removed with the link alone", async () => {
    const share = await make();
    const forged = { id: share.id, key: "A".repeat(22) };
    expect((await make({ name: "Hijacked", share: forged })).id).not.toBe(share.id);
    await DELETE(ask("DELETE", forged));
    expect((await readShare(share.id))?.name).toBe("Mine");
    await DELETE(ask("DELETE", share));
    expect(await readShare(share.id)).toBeNull();
  });

  it("never keeps what the allowlist refuses", async () => {
    const elements = { ...spec.elements, bad: { type: "script", props: {}, children: [] }, [spec.root]: { ...spec.elements[spec.root], children: [...spec.elements[spec.root].children, "bad"] } };
    const share = await make({ spec: { ...spec, elements } });
    expect(JSON.stringify(rows.get(share.id)?.spec)).not.toContain("script");
  });

  it("is refused when there is nothing to share, or too much was shared", async () => {
    expect((await POST(ask("POST", { name: "x", spec: { root: "", elements: {} } }))).status).toBe(400);
    full = true;
    expect((await POST(ask("POST", { name: "x", spec }))).status).toBe(429);
  });

  it("exists on the hosted site only", async () => {
    expect(publicAllows("POST", "/api/share") && publicAllows("DELETE", "/api/share")).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_KEEPUP_PUBLIC", "");
    expect((await POST(ask("POST", { name: "x", spec }))).status).toBe(404);
  });
});
