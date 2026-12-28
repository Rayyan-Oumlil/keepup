// Does a change land on what was meant, and only there? Runs eval/cases-<set>.json through the
// model saved in Settings, so it uses your plan or costs money. Options: --set=heldout --model=<id>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { claudePool } from "../src/lib/model/claude";
import { tierFor } from "../src/lib/model/tier";
import { runTurn } from "../src/lib/session/runTurn";
import type { Spec } from "../src/lib/spec/types";
import { fromComponents, type ComponentScreen } from "./convert";
import { liveFetcher, liveSettings } from "./live";
import { changedOutside } from "./locality";

const AT_ONCE = 4;

type Case = {
  id: string;
  type: string;
  screen: string;
  utterance: string;
  selected: string | null;
  hovered: string | null;
  lastEdited: string | null;
  expect: { target: string; candidates?: string[] };
};

const read = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const option = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

const screens: Record<string, Spec> = Object.fromEntries(
  Object.entries(read<Record<string, ComponentScreen>>("eval/screens.json")).map(([name, s]) => [name, fromComponents(s)]),
);
const set = option("set") ?? "dev";
const cases = read<Case[]>(`eval/cases-${set}.json`);
const saved = await liveSettings();
const model = option("model");
const settings = model ? { ...saved, designModel: model, editModel: model } : saved;

/** The elements a case accepts a change to. None means the request is about the whole page. */
const accepted = ({ target, candidates }: Case["expect"]): string[] =>
  target === "none" ? [] : target === "ambiguous" ? (candidates ?? []) : [target];

async function score(test: Case) {
  const spec = screens[test.screen];
  const result = await runTurn({
    utterance: test.utterance,
    spec,
    scope: test.selected,
    pointer: test.selected ? null : test.hovered,
    recent: test.selected ? null : test.lastEdited,
    signal: new AbortController().signal,
    fetcher: liveFetcher(settings),
  });
  // What changed that no acceptable element accounts for.
  const outside = accepted(test.expect)
    .map((key) => changedOutside(spec, result.spec, key))
    .reduce<string[] | null>((least, list) => (least && least.length <= list.length ? least : list), null) ?? [];
  return {
    id: test.id,
    type: test.type,
    utterance: test.utterance,
    ok: result.applied > 0 && !outside.length,
    applied: result.applied,
    outside,
    firstPatchMs: result.firstPatchMs,
    totalMs: result.totalMs,
    error: result.error,
  };
}

const results: Awaited<ReturnType<typeof score>>[] = [];
try {
  for (let i = 0; i < cases.length; i += AT_ONCE) {
    results.push(...(await Promise.all(cases.slice(i, i + AT_ONCE).map(score))));
  }
} finally {
  // The spare processes kept for the next request would hold this script open.
  claudePool.dispose();
}

const at = (field: "firstPatchMs" | "totalMs", share: number) => {
  const values = results.map((r) => r[field]).filter((v): v is number => v !== null).sort((a, b) => a - b);
  return Math.round(values[Math.floor(values.length * share)] ?? 0);
};
const summary = {
  set,
  model: `${settings.provider}: ${tierFor({ utterance: "x", spec: screens[cases[0].screen], scope: null }) === "edit" ? settings.editModel : settings.designModel}`,
  onTarget: `${results.filter((r) => r.ok).length}/${results.length}`,
  firstChangeMs: { p50: at("firstPatchMs", 0.5), p90: at("firstPatchMs", 0.9) },
  totalMs: { p50: at("totalMs", 0.5), p90: at("totalMs", 0.9) },
};

mkdirSync("eval/results", { recursive: true });
writeFileSync(`eval/results/${set}-${settings.provider}.json`, `${JSON.stringify({ summary, results }, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
for (const r of results.filter((r) => !r.ok)) {
  process.stdout.write(`MISS ${r.id} "${r.utterance}" applied ${r.applied}, outside ${r.outside.slice(0, 6).join(",") || "-"} ${r.error ?? ""}\n`);
}
