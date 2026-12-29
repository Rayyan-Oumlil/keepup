// The model reads the sentence. The code only says what was pointed at, and keeps its guarantees.
import { translator } from "@/lib/i18n/translate";
import { describe, expect, it } from "vitest";
import { chipsFor } from "@/components/studio/chips";
import { createDocumentStream } from "@/lib/html/stream";
import { currentSpec } from "@/lib/history/tree";
import { buildUserPrompt } from "@/lib/model/prompt";
import { tierFor } from "@/lib/model/tier";
import { createSession } from "@/lib/session/controller";
import type { GenerateRequest } from "@/lib/session/request";
import { changedElement } from "@/lib/spec/graph";
import { EMPTY_SPEC, type Spec } from "@/lib/spec/types";
import { contrastRatio, readableOn, themeVariables } from "@/lib/theme/css";
import { build, findKey, textOf } from "./helpers";

const page = build('<main><h1>Pricing</h1><div class="card"><button class="px-4">Start</button></div><button class="px-4">Upgrade</button></main>');
const title = findKey(page, "h1");
const start = findKey(page, "button", "Start");
const upgrade = findKey(page, "button", "Upgrade");

function recording(reply: (request: GenerateRequest) => string = () => "") {
  const sent: GenerateRequest[] = [];
  const session = createSession({
    initial: page,
    fetcher: async (request) => (sent.push(request), new Response(reply(request))),
  });
  return { session, sent, spec: () => currentSpec(session.getState().history) };
}

describe("every sentence goes to the model", () => {
  it.each(["make the button red", "make it darker", "delete this", "bigger text", "rends ça plus joli"])("%s", async (said) => {
    const { session, sent } = recording();
    await session.submit(said);
    expect(sent[0]).toMatchObject({ utterance: said, scope: null });
  });

  it("says what is selected", async () => {
    const { session, sent } = recording();
    session.select(upgrade);
    await session.submit("make this bigger");
    expect(sent[0].scope).toBe(upgrade);
  });

  it("says where the pointer is when nothing is selected", async () => {
    const { session, sent } = recording();
    session.hover(start);
    await session.submit("make this red");
    expect(sent[0]).toMatchObject({ scope: null, pointer: start });
  });

  it("says what was changed last, even when the model chose it", async () => {
    const { session, sent } = recording(() => `<kp-edit target="${upgrade}" mode="attrs" class="px-8"></kp-edit>`);
    await session.submit("make the upgrade button wider");
    await session.submit("a bit more");
    expect(sent[1].recent).toBe(upgrade);
  });

  it.each(["undo", "go back", "redo", "stop", "annule", "Annuler", "annule ça", "reviens en arrière", "rétablir"])("keeps %s to itself", async (said) => {
    const { session, sent } = recording();
    await session.submit(said);
    expect(sent).toEqual([]);
  });

  it.each(["undo", "annule", "annule ça", "retour en arrière"])("takes back the last change on “%s”", async (said) => {
    const { session } = recording(() => `<kp-edit target="${upgrade}" mode="attrs" class="px-8"></kp-edit>`);
    await session.submit("make the upgrade button wider");
    expect(session.getState().history.current).toBe(1);
    await session.submit(said);
    expect(session.getState().history.current).toBe(0);
  });

  it("tells the model about the pointer and the last change, only when nothing is picked", () => {
    const request: GenerateRequest = { utterance: "make this red", spec: page, scope: null, pointer: start, recent: upgrade };
    expect(buildUserPrompt(request)).toContain(`pointer is over data-k="${start}"`);
    expect(buildUserPrompt(request)).toContain(`last change was to data-k="${upgrade}"`);
    expect(buildUserPrompt({ ...request, scope: title })).not.toContain("pointer is over");
    expect(buildUserPrompt({ ...request, pointer: "gone", recent: null })).not.toContain("gone");
  });
});

describe("which model", () => {
  const request: GenerateRequest = { utterance: "redesign it all", spec: page, scope: null };

  it("draws a new screen with the design model, and changes one with the edit model", () => {
    expect(tierFor({ ...request, spec: EMPTY_SPEC })).toBe("design");
    expect(tierFor({ ...request, images: [{ mediaType: "image/png", data: "aGk=" }] })).toBe("design");
    expect(tierFor(request)).toBe("edit");
  });
});

describe("what was changed", () => {
  const change = (reply: string) => {
    const stream = createDocumentStream(page, null);
    stream.push(reply);
    stream.end();
    return changedElement(page, stream.spec());
  };

  it("names the one element", () => {
    expect(change(`<kp-edit target="${title}"><h1>Plans</h1></kp-edit>`)).toBe(title);
    expect(change(`<kp-edit target="${start}" mode="attrs" class="px-8"></kp-edit>`)).toBe(start);
  });

  it("names none when several things, or the theme, changed", () => {
    expect(change(`<kp-edit target="${start}" mode="attrs" class="p-1"></kp-edit><kp-edit target="${upgrade}" mode="attrs" class="p-1"></kp-edit>`)).toBeNull();
    expect(change('<kp-theme theme="ink"></kp-theme>')).toBeNull();
  });
});

const restaurant = build(
  '<kp-theme theme="clay" primary="#a8321f" radius="0.25rem" font="inter" headingfont="fraunces"></kp-theme><main><h1 class="text-6xl">Trattoria</h1></main>',
);
const props = (spec: Spec) => spec.elements[spec.root].props;
const themed = (base: Spec, attributes: string) => {
  const stream = createDocumentStream(base, null);
  stream.push(`<kp-theme ${attributes}></kp-theme>`);
  stream.end();
  return stream.spec();
};

describe("a model that only switches between light and dark", () => {
  const dark = themed(restaurant, 'theme="ink"');

  it("keeps the screen's own look, and keeps it readable", () => {
    expect(props(dark)).toMatchObject({ theme: "ink", font: "inter", headingfont: "fraunces", radius: "0.25rem" });
    const { "--primary": primary, "--background": background } = themeVariables(props(dark));
    expect(readableOn(background)).toBe("#ffffff");
    expect(contrastRatio(primary, background)).toBeGreaterThanOrEqual(4.5);
    // Prices and links sit on cards and bands too, which are lighter than the page.
    for (const surface of ["--card", "--muted"]) {
      expect(contrastRatio(primary, themeVariables(props(dark))[surface])).toBeGreaterThanOrEqual(4.5);
    }
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(primary.slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(Math.max(g, b));
  });

  it("goes back to the very same colours", () => {
    expect(themeVariables(props(themed(dark, 'theme="paper"')))).toEqual(themeVariables(props(restaurant)));
  });

  it("keeps the fonts of a screen that never named them", () => {
    const plain = build('<kp-theme theme="paper"></kp-theme><main><h1>Hi</h1></main>');
    expect(themeVariables(props(themed(plain, 'theme="ink"')))["--kp-font-heading"]).toBe(themeVariables(props(plain))["--kp-font-heading"]);
  });

  it("takes a whole new look as given", () => {
    expect(props(themed(restaurant, 'theme="ink" primary="#22d3ee" headingfont="space-grotesk"'))).toMatchObject({
      primary: "#22d3ee",
      headingfont: "space-grotesk",
    });
  });

  it("takes the first theme of a new screen as given", () => {
    expect(props(themed(EMPTY_SPEC, 'theme="ink"'))).toEqual({ theme: "ink" });
  });

  it("can also set the text size", () => {
    expect(props(themed(restaurant, 'theme="ink" textscale="0.9"'))).toMatchObject({ textscale: "0.9", headingfont: "fraunces" });
  });
});

describe("one-press changes need no model", () => {
  const press = (label: string, picked: string[]) => {
    const { session, sent, spec } = recording();
    picked.forEach((key, i) => session.select(key, i > 0));
    const chips = chipsFor({ spec: spec(), picked, submit: (t) => void session.submit(t), apply: session.apply, t: translator("en") });
    chips.find((c) => c.label === label)!.run();
    return { session, sent, spec };
  };

  it("makes the picked element bigger or smaller", () => {
    const bigger = press("Bigger", [upgrade]);
    expect(bigger.spec().elements[upgrade].props.class).toContain("px-5");
    expect(bigger.sent).toEqual([]);
    expect(press("Smaller", [upgrade]).spec().elements[upgrade].props.class).toContain("px-3");
  });

  it("removes every picked element as one step", () => {
    const { session, spec } = press("Remove these", [start, upgrade]);
    expect(textOf(spec(), spec().root)).toBe("Pricing");
    expect(session.getState()).toMatchObject({ selected: null });
    expect(session.getState().history.nodes).toHaveLength(2);
  });

  it("records nothing when there is nothing left to change", () => {
    const huge = build('<main><p class="text-8xl px-16">Big</p></main>');
    const session = createSession({ fetcher: async () => new Response(""), initial: huge });
    const key = findKey(huge, "p");
    chipsFor({ spec: huge, picked: [key], submit: () => {}, apply: session.apply, t: translator("en") }).find((c) => c.label === "Bigger")!.run();
    expect(session.getState().history.nodes).toHaveLength(1);
  });
});
