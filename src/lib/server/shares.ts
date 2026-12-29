/** View-only links on the hosted site, kept in the database behind the server's secret. */
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { sanitizeSpec } from "@/lib/html/sanitize";
import { specSchema } from "@/lib/spec/schema";
import type { Spec } from "@/lib/spec/types";
import { database, visitorOf } from "./account";
import { projectName } from "./projects";

const TOKEN = /^[\w-]{22}$/;
const token = () => randomBytes(16).toString("base64url");
const hash = (key: string) => createHash("sha256").update(key).digest("hex");
const secret = () => process.env.KEEPUP_GUEST_SECRET;

export const shareRefSchema = z.object({ id: z.string().regex(TOKEN), key: z.string().regex(TOKEN) });
export const shareSchema = z.object({ name: projectName, spec: specSchema, share: shareRefSchema.optional() });

export type ShareRef = z.infer<typeof shareRefSchema>;
type Shared = { name: string; spec: Spec };

/** Null when the visitor made too many links today. */
export async function saveShare(request: Request, { name, spec }: Shared, share?: ShareRef): Promise<ShareRef | null> {
  const db = database();
  if (share) {
    const { data, error } = await db.rpc("update_share", { secret: secret(), share_id: share.id, key_hash: hash(share.key), name, spec });
    if (error) throw new Error(`Updating a share failed: ${error.message}`);
    // Otherwise the link was removed, from another tab perhaps: make a new one.
    if (data) return share;
  }
  const made = { id: token(), key: token() };
  const { data, error } = await db.rpc("create_share", {
    secret: secret(), visitor: visitorOf(request), share_id: made.id, key_hash: hash(made.key), name, spec,
  });
  if (error || data === "refused") throw new Error(`Creating a share failed: ${error?.message ?? data}`);
  return data === "ok" ? made : null;
}

export async function removeShare({ id, key }: ShareRef): Promise<void> {
  const { error } = await database().rpc("remove_share", { secret: secret(), share_id: id, key_hash: hash(key) });
  if (error) throw new Error(`Removing a share failed: ${error.message}`);
}

export async function readShare(id: string): Promise<Shared | null> {
  if (!TOKEN.test(id)) return null;
  const { data, error } = await database().rpc("read_share", { secret: secret(), share_id: id });
  if (error) throw new Error(`Reading a share failed: ${error.message}`);
  if (!data) return null;
  const { name, spec } = z.object({ name: projectName, spec: specSchema }).parse(data);
  return { name, spec: sanitizeSpec(spec) };
}
