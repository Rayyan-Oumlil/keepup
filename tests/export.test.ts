import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { componentSource, screenFiles } from "@/lib/export/components";
import { buildProjectFiles } from "@/lib/export/project";
import { writeIntoFolder } from "@/lib/export/write";
import { sanitizeSpec } from "@/lib/html/sanitize";
import { build, findKey } from "./helpers";

const screen = build(
  '<header data-section="header"><a href="#"><i data-icon="arrow-right" class="h-4"></i>Acme</a></header>' +
    '<main data-section="hero" style="max-width: 40rem; --gap: 2px"><h1 class="text-4xl">Ship {faster} &lt;now&gt;</h1>' +
    '<p><strong>Hi</strong> <em>there</em></p><label for="e">Email</label><input id="e" type="email" value="a@b.c" required>' +
    '<textarea rows="3">notes</textarea><img alt="chart"><svg viewBox="0 0 4 4" stroke-width="2"><path stroke-linecap="round" d="M0 0"/></svg>' +
    '<i data-icon="not-a-real-icon"></i><pre>  two\n  lines</pre></main>' +
    '<footer><table><tbody><tr><td colspan="2">x</td></tr></tbody></table></footer>',
);

const syntaxErrors = (files: Record<string, string>) =>
  Object.entries(files)
    .filter(([path]) => path.endsWith(".tsx"))
    .flatMap(([path, source]) =>
      (ts.transpileModule(source, { fileName: path, reportDiagnostics: true, compilerOptions: { jsx: ts.JsxEmit.Preserve } })
        .diagnostics ?? []).map((d) => `${path}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`),
    );

describe("screenFiles", () => {
  const files = screenFiles(screen);

  it("writes one component per section and composes them", () => {
    expect(Object.keys(files).sort()).toEqual(["Footer.tsx", "Header.tsx", "Hero.tsx", "Screen.tsx"]);
    expect(files["Screen.tsx"]).toContain('import Hero from "./Hero";');
    expect(syntaxErrors(files)).toEqual([]);
  });

  it("turns markup into idiomatic JSX", () => {
    const hero = files["Hero.tsx"];
    expect(hero).toContain('style={{ maxWidth: "40rem", "--gap": "2px" } as object as CSSProperties}');
    expect(hero).toContain('{"Ship {faster} <now>"}');
    expect(hero).toContain('htmlFor="e"');
    expect(hero).toContain('defaultValue="a@b.c" required');
    expect(hero).toContain('rows={3} defaultValue="notes"');
    expect(hero).toContain('strokeWidth="2"');
    expect(hero).toContain('strokeLinecap="round"');
    expect(files["Footer.tsx"]).toContain("colSpan={2}");
  });

  it("uses lucide-react, with a stand-in for icons that do not exist", () => {
    expect(files["Header.tsx"]).toContain('import { ArrowRight } from "lucide-react";');
    expect(files["Header.tsx"]).toContain('<ArrowRight className="h-4" aria-hidden="true" />');
    expect(files["Hero.tsx"]).toContain('import { Circle } from "lucide-react";');
  });

  it("leaves no editor attributes behind", () => {
    expect(Object.values(files).join()).not.toMatch(/data-k|data-section|data-icon/);
  });

  it("keeps component names valid and distinct from the icons they import", () => {
    const odd = build(
      '<div data-section="1st <b>"><p>a</p></div><div data-section="table"><i data-icon="table"></i></div>' +
        "<div><h2>Table</h2></div><div></div>",
    );
    const names = screenFiles(odd);
    expect(syntaxErrors(names)).toEqual([]);
    expect(Object.keys(names)).toHaveLength(5);
  });

  it("copies a single element as a component", () => {
    expect(componentSource(screen, findKey(screen, "h1"), "Title")).toContain("export default function Title()");
  });
});

describe("buildProjectFiles", () => {
  it("asks for no tab icon it does not ship", () => {
    expect(buildProjectFiles(build("<main><h1>Hi</h1></main>"))["index.html"]).toContain('<link rel="icon" href="data:," />');
  });

  it("is a complete project with the theme and fonts it uses", () => {
    const themed = { ...screen, elements: { ...screen.elements, root: { ...screen.elements.root, props: { theme: "ink", primary: "#16a34a" } } } };
    const files = buildProjectFiles(themed);
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining(["package.json", "index.html", "src/main.tsx", "src/App.tsx", "src/theme.css", "src/components/Screen.tsx"]),
    );
    expect(files["src/theme.css"]).toContain("--primary: #16a34a;");
    const dependencies = JSON.parse(files["package.json"]).dependencies;
    expect(dependencies).toHaveProperty("@fontsource-variable/geist");
    expect(dependencies).toHaveProperty("lucide-react");
    expect(syntaxErrors(files)).toEqual([]);
  });
});

describe("sanitizeSpec", () => {
  it("cleans a screen that did not come through the parser", () => {
    const dirty = {
      root: "root",
      elements: {
        root: { type: "#root", props: { theme: "ink", evil: "x" }, children: ["a", "b", "gone"] },
        a: { type: "script", props: {}, children: [] },
        b: { type: "a", props: { href: "javascript:x", onclick: "y", class: "c" }, children: [] },
      },
    };
    expect(sanitizeSpec(dirty).elements).toEqual({
      root: { type: "#root", props: { theme: "ink" }, children: ["b"] },
      b: { type: "a", props: { class: "c" }, children: [] },
    });
  });
});

describe("writeIntoFolder", () => {
  let dir: string;
  beforeEach(async () => void (dir = await mkdtemp(join(tmpdir(), "keepup-out-"))));
  afterEach(async () => rm(dir, { recursive: true, force: true }));

  it("writes and later rewrites its own files", async () => {
    const first = await writeIntoFolder(dir, "My Landing!", screen, "p1");
    expect(first.folder).toBe(join(dir, "my-landing"));
    expect(first.files).toContain("Screen.tsx");
    await writeIntoFolder(dir, "My Landing!", screen, "p1");
    expect(await readFile(join(first.folder, "Screen.tsx"), "utf8")).toMatch(/^\/\/ Generated by Keepup/);
  });

  it("never overwrites a file it did not write, and writes nothing in that case", async () => {
    await mkdir(join(dir, "landing"));
    await writeFile(join(dir, "landing", "Header.tsx"), "mine", "utf8");
    await expect(writeIntoFolder(dir, "landing", screen, "p1")).rejects.toThrow(/Header\.tsx/);
    expect(await readFile(join(dir, "landing", "Header.tsx"), "utf8")).toBe("mine");
    await expect(readFile(join(dir, "landing", "Screen.tsx"), "utf8")).rejects.toThrow();
  });

  it("cannot be steered outside the folder, and needs the folder to exist", async () => {
    expect((await writeIntoFolder(dir, "../../etc", screen, "p1")).folder).toBe(join(dir, "etc"));
    await expect(writeIntoFolder(join(dir, "nope"), "x", screen, "p1")).rejects.toThrow(/does not exist/);
    await expect(writeIntoFolder("relative/path", "x", screen, "p1")).rejects.toThrow(/full path/);
  });
});

describe("copying the whole screen", () => {
  it("wraps every section in one component", () => {
    const code = componentSource(build('<header><h1>Hi</h1></header><main><p>There</p></main>'), "root", "Screen");
    expect(code).toContain("export default function Screen()");
    expect(code).toMatch(/<>\n\s+<header>[\s\S]*<main>[\s\S]*<\/>/);
    expect(code).not.toContain("#root");
  });
});
