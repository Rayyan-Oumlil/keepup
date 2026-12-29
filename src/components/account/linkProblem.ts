/** Why an email link did not work, or null when the address carries no problem. */
export function linkProblem(hash: string): string | null {
  const answer = new URLSearchParams(hash.replace(/^#/, ""));
  if (!answer.has("error")) return null;
  if (answer.get("error_code") === "otp_expired") return "That link has expired or was already used. Try signing in, or ask for a new one with “Forgot your password?”.";
  return answer.get("error_description") ?? "That link did not work. Try signing in.";
}
