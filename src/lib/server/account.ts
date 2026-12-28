/** Who is asking on the hosted site, and whether they may still generate today. */
import { createClient } from "@supabase/supabase-js";
import { fail } from "./requests";

const REFUSALS: Record<string, [number, string]> = {
  signed_out: [401, "Sign in to create screens."],
  user_limit: [429, "You have used today's screens. Come back tomorrow."],
  site_limit: [429, "Keepup has reached today's limit. Come back tomorrow."],
};

export const signInNeeded = () => fail(...REFUSALS.signed_out);

/** Counts one generation in the database, which checks the token and holds the limits. */
export async function takeGeneration(authorization: string): Promise<Response | null> {
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error, status } = await client.rpc("take_generation");
  if (status === 401 || status === 403) return signInNeeded();
  if (error) {
    console.error("Counting a generation failed", error);
    return fail(503, "Your account could not be checked. Try again in a moment.");
  }
  return data === "ok" ? null : fail(...(REFUSALS[data as string] ?? REFUSALS.signed_out));
}
