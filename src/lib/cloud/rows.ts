/** `ProjectRows` on Supabase. The database's row rules keep each user to their own rows. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Project } from "@/lib/server/projects";
import { CloudError, type ProjectRows } from "./projects";

const COLUMNS = "id, name, theme, history, revision, writer, createdAt:created_at, updatedAt:updated_at";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Reply<T> = { data: T | null; error: { message: string } | null; status: number };

function unwrap<T>({ data, error, status }: Reply<T>): T {
  // Status 0 means the request never arrived, which autosave retries.
  if (error) throw new CloudError(`Your screens could not be reached: ${error.message}`, status || undefined);
  return data as T;
}

export function supabaseRows(client: SupabaseClient): ProjectRows {
  const table = () => client.from("projects");
  const signedIn = async () => {
    const { data } = await client.auth.getSession();
    if (!data.session) throw new CloudError("Sign in to see your screens.", 401);
  };

  return {
    async list(limit) {
      await signedIn();
      return unwrap<Project[]>(await table().select(COLUMNS).order("updated_at", { ascending: false }).limit(limit));
    },
    async get(id) {
      await signedIn();
      if (!UUID.test(id)) return null;
      return unwrap<Project>(await table().select(COLUMNS).eq("id", id).maybeSingle());
    },
    async insert(row) {
      await signedIn();
      return unwrap<Project>(await table().insert(row).select(COLUMNS).single());
    },
    async update(id, { updatedAt, ...changes }, guard) {
      await signedIn();
      let query = table().update({ ...changes, updated_at: updatedAt }).eq("id", id);
      if (guard) {
        const revision = Math.trunc(guard.revision);
        query =
          guard.writer && UUID.test(guard.writer)
            ? query.or(`revision.eq.${revision},writer.eq.${guard.writer}`)
            : query.eq("revision", revision);
      }
      // PostgREST checks an `or` filter again on the rows it returns, so they must include its columns.
      return unwrap<{ id: string }[]>(await query.select("id, revision, writer")).length > 0;
    },
    async adopt({ id, name, theme, history, revision, writer, createdAt, updatedAt }) {
      await signedIn();
      const row = { id, name, theme, history, revision, writer, created_at: createdAt, updated_at: updatedAt };
      unwrap(await table().upsert(row, { onConflict: "id", ignoreDuplicates: true }));
    },
    async remove(id) {
      await signedIn();
      return unwrap<{ id: string }[]>(await table().delete().eq("id", id).select("id")).length > 0;
    },
  };
}
