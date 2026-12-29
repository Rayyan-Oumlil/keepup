/** Whether whoever is asking on the hosted site may still generate today. */
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { fail } from "./requests";

const REFUSALS: Record<string, [number, string]> = {
  signed_out: [401, "Sign in again to keep going."],
  guest_limit: [401, "You have used today's free changes. Create a free account to keep going: your screen comes with you."],
  guests_full: [401, "Too many visitors are drawing today. Create a free account to keep going."],
  user_limit: [429, "You have used today's screens. Come back tomorrow."],
  site_limit: [429, "Keepup has reached today's limit. Come back tomorrow."],
};

export const database = (authorization?: string) =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: authorization ? { Authorization: authorization } : {} },
    auth: { persistSession: false, autoRefreshToken: false },
  });

/**
 * The address the host saw (Vercel and our proxy set x-real-ip themselves, so a visitor cannot
 * choose it), or the one the website forwarded, proven by the shared secret.
 */
export function visitorAddress(request: Request): string {
  const secret = process.env.KEEPUP_GUEST_SECRET;
  const forwarded = Boolean(secret) && request.headers.get("x-keepup-proxy") === secret;
  return request.headers.get(forwarded ? "x-keepup-visitor" : "x-real-ip") ?? "unknown";
}

/** The visitor's address, scrambled. */
export const visitorOf = (request: Request) =>
  createHash("sha256")
    .update(`${process.env.KEEPUP_GUEST_SECRET}:${visitorAddress(request)}`)
    .digest("hex");

/** Who is asking: an account by its token, anyone else by the scrambled address. */
function asking(request: Request) {
  const authorization = request.headers.get("authorization");
  const signedIn = authorization?.startsWith("Bearer ") ? authorization : undefined;
  return { signedIn: Boolean(signedIn), db: database(signedIn), key: { secret: process.env.KEEPUP_GUEST_SECRET, visitor: visitorOf(request) } };
}

/** Counts one generation in the database, which holds the limits for accounts and for guests. */
export async function takeGeneration(request: Request): Promise<Response | null> {
  const { signedIn, db, key } = asking(request);
  const { data, error, status } = signedIn ? await db.rpc("take_generation") : await db.rpc("take_guest_generation", key);
  if (status === 401 || status === 403) return fail(...REFUSALS.signed_out);
  if (error) {
    console.error("Counting a generation failed", error);
    return fail(503, "Your account could not be checked. Try again in a moment.");
  }
  const refusal = REFUSALS[data as string];
  if (data !== "ok" && !refusal) console.error("The database refused to count a generation", data);
  return data === "ok" ? null : fail(...(refusal ?? [503, "Your visit could not be checked. Try again in a moment."]));
}

/** A drawing that failed is not the visitor's to pay for. */
export async function giveBackGeneration(request: Request): Promise<void> {
  const { db, key } = asking(request);
  const { error } = await db.rpc("give_back_generation", key);
  if (error) console.error("Giving a generation back failed", error);
}

/** How many are left today. Null when it cannot be read: the drawing matters more than the number. */
export async function generationsLeft(request: Request): Promise<number | null> {
  const { db, key } = asking(request);
  const { data, error } = await db.rpc("generations_left", key);
  if (error) console.error("Reading what is left failed", error);
  return error ? null : (data as number);
}
