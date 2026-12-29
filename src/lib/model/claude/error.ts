/**
 * A failure whose message is safe and useful to show to the owner.
 * `visitor` is what someone else using the hosted site is told, when it can help them.
 */
export class ClaudeCodeError extends Error {
  constructor(message: string, readonly visitor?: string) {
    super(message);
  }
}
