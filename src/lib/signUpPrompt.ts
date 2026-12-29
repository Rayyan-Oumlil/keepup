/** Said by whatever finds that a visitor needs an account now; the app answers with the account box. */
export const SIGN_UP_EVENT = "keepup:sign-up";

export type AccountPrompt = { mode: "in" | "up"; reason?: string };

/** What the account box should say after this answer, or null when no account is needed. */
export async function accountPrompt(response: Response, signedIn: boolean): Promise<AccountPrompt | null> {
  if (response.status !== 401) return null;
  const { error } = (await response.clone().json()) as { error: string };
  return { mode: signedIn ? "in" : "up", reason: error };
}
