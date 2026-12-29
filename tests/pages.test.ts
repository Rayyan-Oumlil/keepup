import { describe, expect, it } from "vitest";
import { screenFiles } from "@/lib/export/components";
import { createDocumentStream } from "@/lib/html/stream";
import { buildUserPrompt } from "@/lib/model/prompt";
import { linkedPage, pagesOf, pageView } from "@/lib/spec/pages";
import { EMPTY_SPEC, type Spec } from "@/lib/spec/types";

function draw(markup: string, from: Spec = EMPTY_SPEC): Spec {
  const document = createDocumentStream(from, null);
  document.push(markup);
  document.end();
  return document.spec();
}
const site = draw(
  '<nav><a href="#Notre carte">Carte</a><a href="#top">Top</a></nav><section data-page="Accueil"><h1>Bonjour</h1></section>' +
    '<section data-page="Notre carte"><h2>Carte</h2></section><section data-page="Notre carte"><p>Vins</p></section><footer>Pied</footer>',
);
const shown = (spec: Spec) => spec.elements[spec.root].children.map((key) => spec.elements[key].type);

describe("several pages in one screen", () => {
  it("lists them in order", () => {
    expect(pagesOf(site)).toEqual([{ id: "accueil", name: "Accueil" }, { id: "notre-carte", name: "Notre carte" }]);
    expect(pagesOf(draw("<main><h1>One</h1></main>"))).toEqual([]);
  });

  it("shows a page with what all pages share, and the first page by default", () => {
    expect(shown(pageView(site, "notre-carte"))).toEqual(["nav", "section", "section", "footer"]);
    expect(shown(pageView(site, null))).toEqual(["nav", "section", "footer"]);
    expect(shown(pageView(site, "gone"))).toEqual(["nav", "section", "footer"]);
    const single = draw("<main><h1>One</h1></main>");
    expect(pageView(single, "x")).toBe(single);
  });

  it("follows links however the name is written", () => {
    for (const href of ["#Notre carte", "#notre-carte", "#/notre-carte", "#Notre%20carte"]) {
      expect(linkedPage(site, href)?.id).toBe("notre-carte");
    }
    for (const href of ["#top", "#100%", "https://notre-carte", ""]) expect(linkedPage(site, href)).toBeNull();
  });

  it("tells the model which page is being looked at", () => {
    const prompt = buildUserPrompt({ utterance: "add prices", spec: site, scope: null, page: "Notre carte" });
    expect(prompt).toContain('Pages: "Accueil", "Notre carte". The person is looking at "Notre carte".');
  });

  it("can name the pages of a screen that had none", () => {
    const one = draw("<nav>Menu</nav><section><h1>Hi</h1></section>");
    const section = one.elements[one.root].children[1];
    const two = draw(
      `<kp-edit target="${section}" mode="attrs" data-page="Home"></kp-edit><kp-edit target="root" mode="append"><section data-page="About"><h1>Us</h1></section></kp-edit>`,
      one,
    );
    expect(pagesOf(two).map((page) => page.name)).toEqual(["Home", "About"]);
  });

  it("keeps the shared footer under a page added after it", () => {
    const more = draw('<kp-edit target="root" mode="append"><section data-page="Contact"><h1>Write</h1></section></kp-edit>', site);
    expect(shown(pageView(more, "contact"))).toEqual(["nav", "section", "footer"]);
    expect(Object.keys(screenFiles(more)).slice(-3)).toEqual(["Contact.tsx", "Footer.tsx", "Screen.tsx"]);
  });

  it("exports pages that change with the address", () => {
    const files = screenFiles(site);
    expect(Object.keys(files)).toEqual(["Nav.tsx", "Accueil.tsx", "NotreCarte.tsx", "NotreCarte2.tsx", "Footer.tsx", "Screen.tsx"]);
    expect(files["Screen.tsx"]).toContain('{page === "notre-carte" && <NotreCarte />}');
    expect(files["Screen.tsx"]).toContain("      <Nav />");
    expect(files["Nav.tsx"]).toContain('href="#notre-carte"');
    expect(files["Nav.tsx"]).toContain('href="#top"');
    expect(files["Screen.tsx"]).toContain('from "react"');
  });
});
