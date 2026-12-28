// Times the model saved in Settings on fixed prompts. This spends money on your key, or your plan limits.
// Usage: npm run bench
import { liveFetcher, liveSettings } from "../eval/live";
import { claudePool } from "../src/lib/model/claude";
import { runTurn, type TurnResult } from "../src/lib/session/runTurn";
import { EMPTY_SPEC } from "../src/lib/spec/types";

const settings = await liveSettings();

const PROMPTS = [
  "a pricing page with three plans", "a sales dashboard", "a sign-in screen", "a settings page",
  "a booking page for a design studio", "a dashboard for a small gym",
];
const EDITS = ["make it feel calmer", "add a footer with a help link", "rewrite the heading to sound friendlier"];

async function time(utterance: string, spec = EMPTY_SPEC): Promise<TurnResult> {
  const result = await runTurn({ utterance, spec, scope: null, signal: new AbortController().signal, fetcher: liveFetcher(settings) });
  if (result.error) throw new Error(result.error);
  console.log(
    `${utterance.padEnd(44)} first=${Math.round(result.firstPatchMs ?? -1)}ms total=${Math.round(result.totalMs)}ms ` +
      `applied=${result.applied} problems=${result.problems.length} retried=${result.retried}`,
  );
  return result;
}

const percentile = (values: number[], p: number) =>
  Math.round([...values].sort((a, b) => a - b)[Math.max(0, Math.min(values.length - 1, Math.ceil(p * values.length) - 1))]);

function report(label: string, rows: TurnResult[]) {
  const first = rows.map((r) => r.firstPatchMs).filter((v): v is number => v !== null);
  const clean = rows.filter((r) => r.applied && !r.problems.length && !r.retried).length;
  console.log(`\n${label}: first change p50=${percentile(first, 0.5)}ms p95=${percentile(first, 0.95)}ms, clean replies ${clean}/${rows.length}\n`);
}

console.log(`${settings.provider}: ${settings.designModel} (new) / ${settings.editModel} (edits)\n`);
const created: TurnResult[] = [];
for (const prompt of PROMPTS) created.push(await time(prompt));
report("new screens", created);

const edited: TurnResult[] = [];
for (const prompt of EDITS) edited.push(await time(prompt, created[0].spec));
report("edits", edited);
// The spare processes kept for the next request would hold this script open.
claudePool.dispose();
