import { remove, resize } from "@/lib/edit/element";
import type { Translate } from "@/lib/i18n/translate";
import { isEmptySpec, type Spec } from "@/lib/spec/types";
import { withTheme } from "@/lib/theme/apply";
import { quickStyles } from "@/lib/theme/quick";
import { EXAMPLES } from "../home/examples";
import type { Chip } from "./Dock";

/** A blank screen offers the home page's examples. */
const STARTERS = EXAMPLES.filter((example) => example.kind !== "landing").map((example) => example.prompt);

type Change = (spec: Spec, key: string) => Spec;
const bigger: Change = (spec, key) => resize(spec, key, 1);
const smaller: Change = (spec, key) => resize(spec, key, -1);

const ONE: [string, Change][] = [["Bigger", bigger], ["Smaller", smaller], ["Remove", remove]];
const SEVERAL: [string, Change][] = [["Make these bigger", bigger], ["Make these smaller", smaller], ["Remove these", remove]];

type Options = {
  spec: Spec;
  picked: readonly string[];
  submit: (text: string) => void;
  t: Translate;
  apply: (change: Spec | ((current: Spec) => Spec), label: string) => void;
};

/** The one-press suggestions that fit what is on screen and what is picked. */
export function chipsFor({ spec, picked, submit, apply, t }: Options): Chip[] {
  if (isEmptySpec(spec)) return STARTERS.map((text) => t(text)).map((label) => ({ label, run: () => submit(label) }));
  if (picked.length) {
    return (picked.length > 1 ? SEVERAL : ONE).map(([label, change]) => ({
      label: t(label),
      run: () => apply((current) => picked.reduce(change, current), t(label)),
    }));
  }
  const styles = quickStyles(spec).map(({ label, changes }) => ({ label: t(label), run: () => apply(withTheme(spec, changes), t(label)) }));
  return [...styles, { label: t("Add a page"), run: () => submit(t("Add the next page this site needs, linked from the navigation")) }];
}
