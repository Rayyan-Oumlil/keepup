import { describe, expect, it } from "vitest";
import { demoFrames } from "@/lib/demo/frames";
import type { Spec } from "@/lib/spec/types";
import { withTheme } from "@/lib/theme/apply";
import { themeVariables } from "@/lib/theme/css";
import { quickStyles } from "@/lib/theme/quick";

const SCREEN: Spec = {
  root: "root",
  elements: { root: { type: "#root", props: {}, children: [] } },
};
const styles = (spec: Spec) => quickStyles(spec);
const labels = (spec: Spec) => styles(spec).map((s) => s.label);
const press = (spec: Spec, label: string) => withTheme(spec, styles(spec).find((s) => s.label === label)!.changes);
const rootVars = (spec: Spec) => themeVariables(spec.elements[spec.root].props);

describe("quickStyles", () => {
  it("offers dark on a light screen and light on a dark one", () => {
    expect(labels(SCREEN)).toContain("Make it dark");
    const dark = press(SCREEN, "Make it dark");
    expect(rootVars(dark)["--background"]).toBe("#0e1014");
    expect(labels(dark)).toContain("Make it light");
    expect(labels(dark)).not.toContain("Make it dark");
  });

  it("steps the corners and stops at both ends", () => {
    const round = press(press(SCREEN, "Rounder"), "Rounder");
    expect(rootVars(round)["--radius"]).toBe("1.25rem");
    expect(labels(round)).not.toContain("Rounder");
    const square = press(press(SCREEN, "Sharper"), "Sharper");
    expect(rootVars(square)["--radius"]).toBe("0");
    expect(labels(square)).not.toContain("Sharper");
  });

  it("gives a different main colour each time", () => {
    const first = press(SCREEN, "Another colour");
    const second = press(first, "Another colour");
    expect(rootVars(first)["--primary"]).not.toBe(rootVars(SCREEN)["--primary"]);
    expect(rootVars(second)["--primary"]).not.toBe(rootVars(first)["--primary"]);
  });
});

describe("demoFrames", () => {
  const frames = demoFrames();
  const last = frames[frames.length - 1];

  it("ends on the finished, restyled screen", () => {
    expect(last).toMatchObject({ step: 5, big: true, green: true, dark: true, pin1: false, pin2: false });
    expect(last.words.map((w) => w.text).join(" ")).toBe("Now make it dark");
  });

  it("draws one part at a time and never takes one away", () => {
    frames.reduce((before, frame) => {
      expect(frame.step - before).toBeGreaterThanOrEqual(0);
      expect(frame.step - before).toBeLessThanOrEqual(1);
      expect(frame.hold).toBeGreaterThan(0);
      return frame.step;
    }, 0);
  });

  it("numbers the two parts that are pointed at before changing them", () => {
    const bigger = frames.findIndex((f) => f.big);
    expect(frames[bigger - 1].pin1).toBe(true);
    const green = frames.findIndex((f) => f.green);
    expect(frames[green - 1].pin2).toBe(true);
  });
});
