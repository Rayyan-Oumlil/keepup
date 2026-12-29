import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { supabaseRows } from "@/lib/cloud/rows";

const id = "3f1c0a52-7d3e-4a57-9b0e-2f6f6d0f9a11";
const writer = "11111111-1111-4111-8111-111111111111";

/** PostgREST 12 applies an `or` filter again to the rows an update returns, so those rows must carry its columns. */
function postgrest(stored: { revision: number; writer: string | null }) {
  const allows = (row: Record<string, unknown>, or: string) =>
    or.slice(1, -1).split(",").some((term) => {
      const [column, , value] = term.split(".");
      return String(row[column]) === value;
    });
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const { searchParams } = new URL(String(input));
    const columns = (searchParams.get("select") ?? "").split(",");
    const or = searchParams.get("or");
    const exact = searchParams.get("revision");
    const missing = or?.match(/\w+(?=\.eq)/g)?.find((column) => !columns.includes(column));
    if (missing) return reply(400, { code: "42703", message: `column projects.${missing} does not exist` });
    if (or && !allows(stored, or)) return reply(200, []);
    if (exact && exact !== `eq.${stored.revision}`) return reply(200, []);
    const row: Record<string, unknown> = { id, ...stored, ...JSON.parse(String(init?.body)) };
    return reply(200, or && !allows(row, or) ? [] : [row]);
  };
}

function rows(stored: { revision: number; writer: string | null }) {
  const client = createClient("http://db.test", "key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: postgrest(stored) },
  });
  vi.spyOn(client.auth, "getSession").mockResolvedValue({ data: { session: {} }, error: null } as never);
  return supabaseRows(client);
}

describe("saving a screen to an account", () => {
  const changes = { revision: 1, updatedAt: "2026-12-29T00:00:00Z" };

  it("saves over the revision it started from", async () => {
    const saved = rows({ revision: 0, writer: null }).update(id, { ...changes, writer }, { revision: 0, writer });
    await expect(saved).resolves.toBe(true);
  });

  it("saves over the same window's own write", async () => {
    const saved = rows({ revision: 1, writer }).update(id, { ...changes, writer }, { revision: 0, writer });
    await expect(saved).resolves.toBe(true);
  });

  it("refuses to write over another window", async () => {
    const saved = rows({ revision: 4, writer: "other" }).update(id, { ...changes, writer }, { revision: 0, writer });
    await expect(saved).resolves.toBe(false);
  });

  it("saves without a window name", async () => {
    await expect(rows({ revision: 0, writer: null }).update(id, changes, { revision: 0 })).resolves.toBe(true);
  });
});
