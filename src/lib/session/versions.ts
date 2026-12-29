/** Several designs of one request, drawn side by side for the user to pick from. */
import { EMPTY_SPEC, isEmptySpec, type Spec } from "@/lib/spec/types";
import type { ReferenceImage } from "./request";
import { runTurn, type Fetcher } from "./runTurn";

export const VERSIONS = 3;

export type Version = { spec: Spec; working: boolean; error: string | null };
export type Asked = { text: string; images?: ReferenceImage[] };

type Options = Asked & {
  fetcher: Fetcher;
  signal: AbortSignal;
  onChange: (versions: Version[]) => void;
  /** Told how many drawings are left today, when the site counts them. */
  onLeft: (left: number) => void;
};

export async function drawVersions({ text, images, fetcher, signal, onChange, onLeft }: Options): Promise<void> {
  let versions: Version[] = Array.from({ length: VERSIONS }, () => ({ spec: EMPTY_SPEC, working: true, error: null }));
  let fewest = Infinity;
  const change = (index: number, next: Partial<Version>) => {
    if (signal.aborted) return;
    versions = versions.map((version, i) => (i === index ? { ...version, ...next } : version));
    onChange(versions);
  };
  onChange(versions);

  await Promise.all(
    versions.map(async (_, i) => {
      const result = await runTurn({
        utterance: text, images, spec: EMPTY_SPEC, scope: null, variant: i + 1, fetcher, signal,
        onSpec: (spec) => change(i, { spec }),
      });
      const error = result.error ?? (isEmptySpec(result.spec) ? "Nothing was drawn." : null);
      change(i, { spec: result.spec, working: false, error });
      if (result.left === null || signal.aborted) return;
      fewest = Math.min(fewest, result.left);
      onLeft(fewest);
    }),
  );
}
