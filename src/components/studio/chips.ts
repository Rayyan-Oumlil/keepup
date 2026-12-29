import { remove, resize } from "@/lib/edit/element";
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
  apply: (change: Spec | ((current: Spec) => Spec), label: string) => void;
};

const ADD_PAGE = "Add a page";

/** The one-press suggestions that fit what is on screen and what is picked. */
export function chipsFor({ spec, picked, submit, apply }: Options): Chip[] {
  if (isEmptySpec(spec)) return STARTERS.map((label) => ({ label, run: () => submit(label) }));
  if (picked.length) {
    return (picked.length > 1 ? SEVERAL : ONE).map(([label, change]) => ({
      label,
      run: () => apply((current) => picked.reduce(change, current), label),
    }));
  }
  const styles = quickStyles(spec).map(({ label, changes }) => ({ label, run: () => apply(withTheme(spec, changes), label) }));
  return [...styles, { label: ADD_PAGE, run: () => submit("Add the next page this site needs, linked from the navigation") }];
}
