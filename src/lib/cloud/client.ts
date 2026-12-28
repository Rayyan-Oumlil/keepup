/** The hosted site's accounts and database. The publishable key is meant to be public: the database rules protect the rows. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Accounts are not set up: the Supabase URL and publishable key are missing.");
  return (client ??= createClient(url, key));
}
