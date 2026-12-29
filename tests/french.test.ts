import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EXAMPLES, SURPRISES } from "@/components/home/examples";
import { FRENCH } from "@/lib/i18n/fr";
import { languageFrom, translator } from "@/lib/i18n/translate";
import { CORNERS, titled } from "@/lib/theme/words";
import { THEMES } from "@/lib/theme/themes";

const files = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(folder, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(folder, entry.name)] : [],
  );
const sources = [...files("src/components"), ...files("src/app")].map((path) => [path, readFileSync(path, "utf8")] as const);
const t = translator("fr");
const said = (text: string) => t(text) !== text || Object.hasOwn(FRENCH, text);

describe("the French interface", () => {
  it("has every text the interface asks for", () => {
    const asked = sources.flatMap(([, source]) => [...source.matchAll(/\bt\([^"()]*(?:"((?:[^"\\]|\\.)*)"(?:[^"()]*: "((?:[^"\\]|\\.)*)")?)/g)].flatMap((m) => [m[1], m[2]].filter(Boolean)));
    expect(asked.length).toBeGreaterThan(150);
    expect(asked.filter((text) => !Object.hasOwn(FRENCH, text))).toEqual([]);
  });

  it("has the texts kept in lists", () => {
    const lists = [...EXAMPLES.flatMap((e) => [e.chip, e.title, e.prompt]), ...SURPRISES, ...CORNERS.map(([name]) => name), ...THEMES.map(titled)];
    expect(lists.filter((text) => !said(text))).toEqual([]);
  });

  it("has what a visitor can be answered by the server and the session", () => {
    const answers = ["src/lib/server/account.ts", "src/app/api/share/route.ts", "src/app/api/export/route.ts", "src/lib/session/controller.ts", "src/lib/browser/projects.ts", "src/lib/cloud/projects.ts", "src/lib/cloud/rows.ts"]
      .flatMap((path) => [...readFileSync(path, "utf8").matchAll(/"([A-Z][^"]+[.?])"/g)].map((m) => m[1]))
      .filter((text) => !text.startsWith("Invalid request") && !text.startsWith("Links are made"));
    expect(answers.length).toBeGreaterThan(12);
    expect(answers.filter((text) => !said(text))).toEqual([]);
  });

  it("leaves no English between tags", () => {
    const bare = sources.flatMap(([path, source]) => [...source.matchAll(/<(?:p|b|span|button|small|h[1-3]|a|option|small)\b[^<>{}]*>([^<>{};\\]*[a-z]{3}[^<>{};\\]*)</g)].map((m) => `${path}: ${m[1].trim()}`));
    expect(bare.filter((text) => !/: (keepup|Lumen|Harbor)$/.test(text))).toEqual([]);
  });

  it("keeps the same blanks in both languages", () => {
    const blanks = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
    expect(Object.entries(FRENCH).filter(([en, fr]) => String(blanks(en)) !== String(blanks(fr)))).toEqual([]);
  });

  it("recognises a message that arrives already filled in", () => {
    expect(t("Keepup is very busy right now. Try again in about 2 hours.")).toBe("Keepup est très occupé en ce moment. Réessayez dans environ 2 heures.");
    expect(t("Theme: Ink")).toBe("Theme: Ink");
    expect(t("Something nobody wrote")).toBe("Something nobody wrote");
  });

  it("follows the choice, then the browser", () => {
    expect(languageFrom(undefined, "fr-CA,fr;q=0.9,en;q=0.8")).toBe("fr");
    expect(languageFrom(undefined, "de,en-US;q=0.7,fr;q=0.3")).toBe("en");
    expect(languageFrom("en", "fr-CA")).toBe("en");
    expect(languageFrom("xx", null)).toBe("en");
  });
});
