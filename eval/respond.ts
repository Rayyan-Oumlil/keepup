/** Wraps a model's text stream the way the HTTP route would. */
export function toResponse(source: AsyncIterable<string>): Response {
  const iterator = source[Symbol.asyncIterator]();
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      async pull(controller) {
        const { done, value } = await iterator.next();
        if (done) controller.close();
        else controller.enqueue(encoder.encode(value));
      },
    }),
  );
}
