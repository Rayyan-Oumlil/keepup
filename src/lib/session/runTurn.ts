import { createDocumentStream } from "@/lib/html/stream";
import { finalizeSpec } from "@/lib/spec/graph";
import { isEmptySpec, type Spec } from "@/lib/spec/types";
import type { GenerateRequest, ReferenceImage } from "./request";
import { createReplyReader, LEFT_HEADER } from "./wire";

export type Fetcher = (body: GenerateRequest, signal: AbortSignal) => Promise<Response>;

export type TurnResult = {
  spec: Spec;
  applied: number;
  problems: string[];
  error: string | null;
  aborted: boolean;
  retried: boolean;
  firstPatchMs: number | null;
  totalMs: number;
  model: string | null;
  /** Drawings left today on the hosted site, or null when unknown. */
  left: number | null;
};

type TurnOptions = {
  utterance: string;
  spec: Spec;
  scope: string | null;
  pins?: string[];
  pointer?: string | null;
  recent?: string | null;
  page?: string | null;
  variant?: number;
  images?: ReferenceImage[];
  fetcher: Fetcher;
  signal: AbortSignal;
  onSpec?: (spec: Spec) => void;
  now?: () => number;
};

async function errorFrom(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  return typeof body?.error === "string" ? body.error : `Request failed (${response.status})`;
}

async function attempt(options: TurnOptions, started: number, feedback?: string): Promise<TurnResult> {
  const { utterance, spec, scope, pins, pointer, recent, page, variant, images, fetcher, signal, onSpec, now = () => performance.now() } = options;
  const document = createDocumentStream(spec, scope, pins);
  const reply = createReplyReader();
  let error: string | null = null;
  let model: string | null = null;
  let left: number | null = null;
  let firstPatchMs: number | null = null;
  let replied = false;

  const publish = (changed: boolean) => {
    if (!changed || signal.aborted) return;
    firstPatchMs ??= now() - started;
    onSpec?.(document.spec());
  };

  try {
    const response = await fetcher({ utterance, spec, scope, pins, pointer, recent, page, variant, feedback, images }, signal);
    if (!response.ok || !response.body) error = await errorFrom(response);
    else {
      model = response.headers.get("x-keepup-model");
      const counted = response.headers.get(LEFT_HEADER);
      left = counted === null ? null : Number(counted);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done || signal.aborted) break;
        const chunk = reply.read(decoder.decode(value, { stream: true }));
        replied ||= chunk.trim().length > 0;
        publish(document.push(chunk));
      }
      if (!signal.aborted) publish(document.end());
    }
  } catch (cause) {
    if (!signal.aborted) error = cause instanceof Error ? cause.message : "Request failed";
  }
  error = reply.failure() ?? error;

  const problems = document.problems();
  let applied = document.applied();
  let result = applied ? finalizeSpec(document.spec()) : spec;
  if (applied && isEmptySpec(result)) {
    problems.push("the reply did not produce a screen");
    applied = 0;
    result = spec;
  }
  if (!applied && !problems.length && replied && !error) problems.push("the reply contained no markup");

  return {
    spec: result,
    applied,
    problems,
    error,
    model,
    // A failed drawing is given back.
    left: left !== null && reply.failure() !== null ? left + 1 : left,
    aborted: signal.aborted,
    retried: feedback !== undefined,
    firstPatchMs,
    totalMs: now() - started,
  };
}

/** Streams one model turn into the screen, with a single repair retry. */
export async function runTurn(options: TurnOptions): Promise<TurnResult> {
  const started = (options.now ?? (() => performance.now()))();
  const first = await attempt(options, started);
  if (first.applied || first.error || first.aborted || !first.problems.length) return first;
  return attempt(options, started, first.problems.slice(0, 3).join("; ").slice(0, 1000));
}
