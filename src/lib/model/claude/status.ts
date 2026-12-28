import { execFile } from "node:child_process";
import { claudeEnv, claudeFolder } from "./env";
import { ClaudeCodeError } from "./error";

const PLAN_SIGN_INS = new Set(["claude.ai", "oauth_token"]);
const SIGN_IN = "Claude Code needs you to sign in with your Claude plan. Open Claude Code, run /login, then try again.";

/** Asks the program how it is signed in. Costs no usage. */
export function claudeSignIn([exe, ...prefix]: string[]): Promise<{ plan: string }> {
  return new Promise((resolve, reject) => {
    const options = { env: claudeEnv(), cwd: claudeFolder(), timeout: 20_000, windowsHide: true };
    execFile(exe, [...prefix, "auth", "status"], options, (error, stdout) => {
      try {
        const status = JSON.parse(stdout) as { loggedIn?: boolean; authMethod?: string; subscriptionType?: string };
        if (!status.loggedIn || !PLAN_SIGN_INS.has(status.authMethod ?? "")) return reject(new ClaudeCodeError(SIGN_IN));
        // Only the plan name leaves here: the status also carries the account email.
        resolve({ plan: status.subscriptionType ?? "unknown" });
      } catch {
        console.error("claude auth status failed", error?.message);
        reject(new ClaudeCodeError("Claude Code did not answer. Check that it runs on this computer."));
      }
    });
  });
}
