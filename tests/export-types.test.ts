// Exported components must pass the typechecker of the project they land in.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { componentSource, screenFiles } from "@/lib/export/components";
import { PLAIN_STYLES } from "@/lib/export/jsx";
import { writeIntoFolder } from "@/lib/export/write";
import { TAGS, VOID } from "@/lib/html/allow";
import { sanitizeSpec } from "@/lib/html/sanitize";
import type { Spec, UIElement } from "@/lib/spec/types";
import { build } from "./helpers";

let folder = "";
beforeAll(async () => {
  // Inside the project, so that `react` and `lucide-react` types resolve.
  folder = await mkdtemp(join(resolve("tests"), ".typecheck-"));
});
afterAll(async () => rm(folder, { recursive: true, force: true }));

async function typeErrors(files: Record<string, string>): Promise<string[]> {
  const paths = await Promise.all(
    Object.entries(files).map(async ([name, source]) => {
      await writeFile(join(folder, name), source);
      return join(folder, name);
    }),
  );
  const program = ts.createProgram(paths, {
    jsx: ts.JsxEmit.ReactJSX, strict: true, noEmit: true, skipLibCheck: true, types: [],
    module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022,
  });
  return ts.getPreEmitDiagnostics(program).map((d) => {
    const line = d.file ? d.file.text.split("\n")[d.file.getLineAndCharacterOfPosition(d.start!).line].trim() : "";
    return `${ts.flattenDiagnosticMessageText(d.messageText, " ").slice(0, 140)} :: ${line.slice(0, 120)}`;
  });
}

const VALUES: Record<string, string> = {
  class: "p-1", id: "a", role: "button", title: "t", alt: "a", type: "menu", name: "n", placeholder: "p", value: "v",
  for: "a", checked: "", disabled: "", selected: "", readonly: "", required: "", multiple: "", rows: "2", cols: "2",
  colspan: "2", rowspan: "2", min: "1", max: "9", step: "1", width: "10", height: "10", href: "#", src: "a.png",
  style: "color: red; --gap: 2px; made-up: 1; position: sideways", open: "", label: "l", scope: "col", datetime: "2026",
  lang: "en", dir: "ltr", tabindex: "0", "data-name": "x", viewBox: "0 0 1 1", d: "M0 0", fill: "red", stroke: "red",
  "stroke-width": "2", cx: "1", cy: "1", r: "1", x: "1", y: "1", points: "0 0", offset: "0", "stop-color": "red",
  "text-anchor": "middle", "font-size": "2", xmlns: "http://www.w3.org/2000/svg",
  "aria-label": "l", "aria-hidden": "yes", "aria-valuenow": "70", "aria-valuemin": "0", "aria-valuemax": "100",
  "aria-level": "2", "aria-current": "here", "aria-expanded": "maybe", "aria-live": "loud", "aria-pressed": "1",
};

const single = (type: string, props: Record<string, string>): Spec => {
  const children = VOID.has(type) ? [] : ["t"];
  const elements: Record<string, UIElement> = {
    root: { type: "#root", props: {}, children: ["e"] },
    e: { type, props, children },
    ...(children.length ? { t: { type: "#text", props: { text: "x" }, children: [] } } : {}),
  };
  return { root: "root", elements };
};

describe("exported components typecheck", () => {
  it("for a site with several pages", async () => {
    const files = screenFiles(build('<nav><a href="#Menu">Menu</a></nav><section data-page="Home"><h1>Hi</h1></section><section data-page="Menu"><h1>Food</h1></section>'));
    expect(await typeErrors(files)).toEqual([]);
  }, 60_000);

  it("for every allowed tag carrying every allowed attribute", async () => {
    const files = Object.fromEntries(
      [...TAGS.values()].map((tag, i) => {
        const spec = sanitizeSpec(single(tag, VALUES));
        return [`T${i}.tsx`, componentSource(spec, "e", `T${i}`)];
      }),
    );
    expect([...new Set(await typeErrors(files))].slice(0, 40)).toEqual([]);
  }, 120_000);

  it("for every allowed tag carrying nonsense in every attribute", async () => {
    const nonsense = Object.fromEntries(Object.keys(VALUES).map((name) => [name, "zzz nonsense"]));
    const files = Object.fromEntries(
      [...TAGS.values()].map((tag, i) => [`N${i}.tsx`, componentSource(sanitizeSpec(single(tag, nonsense)), "e", `N${i}`)]),
    );
    expect([...new Set(await typeErrors(files))].slice(0, 40)).toEqual([]);
  }, 120_000);

  it("for a style that repeats a property, keeping the last value", async () => {
    const spec = build('<div style="background: #fff; background: linear-gradient(red, blue)">x</div>');
    const source = componentSource(spec, "root", "Fallback");
    expect(source).toContain('background: "linear-gradient(red, blue)"');
    expect(source).not.toContain("#fff");
    expect(await typeErrors({ "Fallback.tsx": source })).toEqual([]);
  }, 60_000);

  it("leaves ordinary inline styles uncast, whatever their value", async () => {
    const style = [...PLAIN_STYLES].map((name) => `${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: anything at all`);
    const spec = build(`<div style="${style.join("; ")}">x</div>`);
    const source = componentSource(spec, "root", "Plain");
    expect(source).not.toContain("CSSProperties");
    expect(await typeErrors({ "Plain.tsx": source })).toEqual([]);
  }, 60_000);

  it("for a textarea with both a value and text", async () => {
    const spec = build('<textarea value="a">b</textarea>');
    expect(await typeErrors({ "Area.tsx": componentSource(spec, "root", "Area") })).toEqual([]);
  }, 60_000);
});

describe("component names", () => {
  const names = (html: string) => Object.keys(screenFiles(build(html)));

  it("are always valid, unique on Windows and never reserved", () => {
    const files = names(
      ["24h support", "SCREEN", "FAQ", "Faq", "aux", "con", "placeholder", "123"]
        .map((section) => `<section data-section="${section}"><img></section>`)
        .join(""),
    );
    expect(files.every((f) => /^[A-Z][A-Za-z0-9]*\.tsx$/.test(f))).toBe(true);
    expect(new Set(files.map((f) => f.toLowerCase())).size).toBe(files.length);
    expect(files.map((f) => f.toLowerCase())).not.toContain("aux.tsx");
    expect(files.map((f) => f.toLowerCase())).not.toContain("con.tsx");
  });

  it("produce a screen that typechecks", async () => {
    const spec = build('<section data-section="24h support">a</section><section data-section="SCREEN"><img></section>');
    expect(await typeErrors(screenFiles(spec))).toEqual([]);
  }, 60_000);
});

describe("an icon on a button", () => {
  it("keeps the button", () => {
    const code = componentSource(build('<button data-icon="x" aria-label="Close" type="button"></button>'), "root", "Screen");
    expect(code).toContain('<button aria-label="Close" type="button">');
    expect(code).toContain('<X aria-hidden="true" />');
  });
});

describe("two projects and one export folder", () => {
  const screen = build("<main><h1>Hi</h1></main>");

  it("never overwrites another project's screen", async () => {
    const root = await mkdtemp(join(folder, "out-"));
    const first = await writeIntoFolder(root, "Shop", screen, "id-one");
    await expect(writeIntoFolder(root, "Shop", screen, "id-two")).rejects.toThrow(/another project/);
    await expect(writeIntoFolder(root, "Shop", screen, "id-one")).resolves.toEqual(first);
  });

  it("keeps names in other alphabets apart", async () => {
    const root = await mkdtemp(join(folder, "out-"));
    const a = await writeIntoFolder(root, "Мой проект", screen, "a");
    const b = await writeIntoFolder(root, "متجر", screen, "b");
    expect(a.folder).not.toBe(b.folder);
  });
});
