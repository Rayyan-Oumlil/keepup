/** Why the Claude Code program refused, for the owner and for a visitor of the hosted site. */
import { ClaudeCodeError } from "./error";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** A duration, because the server does not know the reader's time zone. */
export function inAbout(seconds: number, now = Date.now()): string {
  const wait = seconds * 1000 - now;
  if (wait < 1.5 * MINUTE) return "in about a minute";
  if (wait < 1.5 * HOUR) return `in about ${Math.round(wait / MINUTE)} minutes`;
  if (wait < 1.5 * DAY) return `in about ${Math.round(wait / HOUR)} hours`;
  return `in about ${Math.round(wait / DAY)} days`;
}

/** `limitedUntil` is null when no limit was announced, and 0 when it was without a time. */
export function explainResult(text: string, limitedUntil: number | null, now = Date.now()): ClaudeCodeError {
  if (limitedUntil !== null || /hit your limit|usage limit|rate limit/i.test(text)) {
    const again = `Try again ${limitedUntil ? inAbout(limitedUntil, now) : "later"}.`;
    return new ClaudeCodeError(`Your Claude plan limit is reached. ${again}`, `Keepup is very busy right now. ${again}`);
  }
  if (/not logged in|\/login|authentication|oauth/i.test(text)) {
    return new ClaudeCodeError("Claude Code is not signed in. Open Claude Code, sign in with your plan, then try again.");
  }
  if (/model/i.test(text)) {
    return new ClaudeCodeError("Claude Code cannot use this model on your plan. Pick another in Settings.");
  }
  return new ClaudeCodeError("Claude Code could not complete the request. See the server log.");
}
