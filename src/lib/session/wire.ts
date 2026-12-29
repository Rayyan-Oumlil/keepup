/**
 * The reply is one text stream: the model's markup, then possibly a failure from
 * this app. The mark between them is a byte the model's text is stripped of, so a
 * reply cut off inside a tag cannot swallow the failure.
 */
const FAILURE = "\u0000";

/** How many drawings the visitor has left today, this one already counted. */
export const LEFT_HEADER = "x-keepup-left";

export const failureChunk = (message: string): string => `${FAILURE}${message}`;

export const hasFailure = (chunk: string): boolean => chunk.includes(FAILURE);

/** For text that comes from the model: it cannot forge a failure. */
export const cleanReply = (text: string): string => text.replaceAll(FAILURE, "");

export function createReplyReader() {
  let failure: string | null = null;
  return {
    /** The markup in this chunk. */
    read(chunk: string): string {
      if (failure !== null) {
        failure += chunk;
        return "";
      }
      const mark = chunk.indexOf(FAILURE);
      if (mark < 0) return chunk;
      failure = chunk.slice(mark + 1);
      return chunk.slice(0, mark);
    },
    failure: (): string | null => failure,
  };
}
