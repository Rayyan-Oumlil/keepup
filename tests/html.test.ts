import { describe, expect, it } from "vitest";
import { serialize } from "@/lib/html/serialize";
import { createDocumentStream } from "@/lib/html/stream";
import { EMPTY_SPEC, isEmptySpec, type Spec } from "@/lib/spec/types";
import { deepFreeze } from "./fixtures";
import { build, findKey, textOf, typesOf } from "./helpers";

const run = (html: string, base: Spec = EMPTY_SPEC, scope: string | null = null) => {
  const stream = createDocumentStream(deepFreeze(base), scope);
  stream.push(html);
  stream.end();
  return stream;
};

const page = () =>
  build(
    '<header class="p-4"><h1>Acme</h1></header>' +
      '<section data-section="plans" class="grid"><div class="card"><h2>Free</h2><button>Start</button></div>' +
      '<div class="card"><h2>Pro</h2><button>Upgrade</button></div></section>',
  );

const keyOf = (spec: Spec, text: string) =>
  Object.keys(spec.elements).find((k) => spec.elements[k].type !== "#root" && textOf(spec, k) === text) as string;

describe("parsing", () => {
  it("builds a tree under one root", () => {
    const spec = run('<div class="a"><h1>Hello</h1><p>World</p></div>').spec();
    expect(typesOf(spec, spec.root)).toEqual(["#root", "div", "h1", "#text", "p", "#text"]);
    expect(serialize(spec)).toBe('<div class="a"><h1>Hello</h1><p>World</p></div>');
  });

  it("shows elements before they are finished, in any chunking", () => {
    const html = '<div class="p-4"><h1>Big &amp; bold</h1><ul><li>one</li><li>two</li></ul></div>';
    const stream = createDocumentStream(EMPTY_SPEC, null);
    stream.push('<div class="p-4"><h1>Big');
    expect(serialize(stream.spec())).toBe('<div class="p-4"><h1>Big</h1></div>');

    const slow = createDocumentStream(EMPTY_SPEC, null);
    for (const char of html) slow.push(char);
    slow.end();
    expect(serialize(slow.spec())).toBe(html);
  });

  it("keeps a space between inline elements and drops indentation", () => {
    const spec = run("<div>\n  <p><strong>Hi</strong> <em>there</em></p>\n  <p>x</p>\n</div>").spec();
    expect(serialize(spec)).toBe("<div><p><strong>Hi</strong> <em>there</em></p><p>x</p></div>");
  });

  it("ignores code fences and chatter around the markup", () => {
    const spec = run("Here you go:\n```html\n<p>x</p>\n```\nEnjoy!").spec();
    expect(serialize(spec)).toBe("<p>x</p>");
  });

  it("keeps self-closing and void elements as siblings", () => {
    const spec = run('<div><img src="a.png" alt="a"><input type="email"/><svg viewBox="0 0 1 1"><path d="M0 0"/><circle r="1"/></svg></div>').spec();
    expect(serialize(spec)).toBe(
      '<div><img src="a.png" alt="a"><input type="email"><svg viewBox="0 0 1 1"><path d="M0 0"></path><circle r="1"></circle></svg></div>',
    );
  });
});

describe("sanitising", () => {
  it("drops scripts, styles and frames with everything inside them", () => {
    const spec = run("<div><script>alert(1)</script><style>p{}</style><iframe><p>x</p></iframe><p>ok</p></div>").spec();
    expect(serialize(spec)).toBe("<div><p>ok</p></div>");
  });

  it("drops handlers, script links and styles that load things", () => {
    const spec = run(
      '<a href="javascript:alert(1)" onclick="x()" style="color:red">a</a>' +
        '<a href="https://example.com">b</a><div style="background:url(http://x/y)">c</div>',
    ).spec();
    expect(serialize(spec)).toBe('<a style="color:red">a</a><a href="https://example.com">b</a><div>c</div>');
  });

  it("is not fooled by entity or case tricks in links", () => {
    const spec = run('<a href="&#106;avascript:alert(1)">a</a><a href=" JAVASCRIPT:x">b</a><A HREF="#top">c</A>').spec();
    expect(serialize(spec)).toBe('<a>a</a><a>b</a><a href="#top">c</a>');
  });

  it("keeps the content of unknown wrappers", () => {
    expect(serialize(run("<html><body><custom-x><p>x</p></custom-x></body></html>").spec())).toBe("<p>x</p>");
  });

  it("survives absurd nesting and huge pages", () => {
    expect(() => run("<div>".repeat(5000))).not.toThrow();
    const stream = run(`<div>${"<p>x</p>".repeat(3000)}</div>`);
    expect(Object.keys(stream.spec().elements).length).toBeLessThanOrEqual(2501);
    expect(stream.problems().join()).toMatch(/large/);
  });

  it("is not wedged by attribute names that exist on every object", () => {
    const spec = run('<div constructor="1" __proto__="2" toString="3"><p>x</p></div><constructor><p>y</p></constructor>').spec();
    expect(serialize(spec)).toBe("<div><p>x</p></div><p>y</p>");
  });
});

describe("edits", () => {
  it("replaces the selection only once the replacement is complete", () => {
    const base = page();
    const pro = keyOf(base, "Upgrade");
    const stream = createDocumentStream(base, pro);
    expect(stream.push('<button class="big">Go ')).toBe(false);
    expect(textOf(stream.spec(), pro)).toBe("Upgrade");
    expect(stream.push("Pro</button>")).toBe(true);
    stream.end();
    expect(textOf(stream.spec(), pro)).toBe("Go Pro");
    expect(stream.spec().elements[pro].props.class).toBe("big");
  });

  it("leaves everything else identical", () => {
    const base = page();
    const stream = run("<button>Buy</button>", base, keyOf(base, "Upgrade"));
    const after = stream.spec();
    for (const key of Object.keys(base.elements)) {
      if (textOf(base, key) !== "Upgrade") expect(after.elements[key]).toBe(base.elements[key]);
    }
  });

  it("keeps the old content when the reply is cut off", () => {
    const base = page();
    const stream = run('<div class="card"><h2>Pro', base, keyOf(base, "Upgrade"));
    expect(serialize(stream.spec())).toBe(serialize(base));
    expect(stream.applied()).toBe(0);
  });

  it("lets a selection be followed by new siblings", () => {
    const base = page();
    const stream = run("<button>Upgrade</button><p>No card needed</p>", base, keyOf(base, "Upgrade"));
    expect(serialize(stream.spec())).toContain("<button>Upgrade</button><p>No card needed</p></div>");
  });

  it("refuses to touch anything outside the selection", () => {
    const base = page();
    const header = keyOf(base, "Acme");
    for (const html of [
      `<kp-edit target="${header}"><h1>Hacked</h1></kp-edit>`,
      `<kp-edit target="${header}" mode="remove"></kp-edit>`,
      "<kp-page><p>new</p></kp-page>",
      '<kp-theme primary="#000000"></kp-theme>',
    ]) {
      const stream = run(html, base, keyOf(base, "Upgrade"));
      expect(serialize(stream.spec())).toBe(serialize(base));
      expect(stream.problems().length).toBeGreaterThan(0);
    }
  });

  it("applies targeted operations without a selection", () => {
    const base = page();
    const free = keyOf(base, "Start");
    const header = findKey(base, "h1", "Acme");
    const stream = run(
      `<kp-edit target="${header}" mode="attrs" class="bg-black"></kp-edit>` +
        `<kp-edit target="${free}" mode="remove"/>` +
        `<kp-edit target="root" mode="append"><footer>bye</footer></kp-edit>` +
        `<kp-edit target="${header}" mode="before"><p>news</p></kp-edit>`,
      base,
    );
    const html = serialize(stream.spec());
    expect(html).toContain('<p>news</p><h1 class="bg-black">Acme</h1>');
    expect(html).not.toContain("Start");
    expect(html.endsWith("<footer>bye</footer>")).toBe(true);
    expect(stream.applied()).toBe(4);
  });

  it("reports unwrapped markup on an existing page instead of wiping it", () => {
    const base = page();
    const stream = run("<p>just this</p>", base);
    expect(serialize(stream.spec())).toBe(serialize(base));
    expect(stream.problems().join()).toMatch(/kp-edit/);
  });

  it("replaces the page on request, and reports unknown targets", () => {
    expect(serialize(run("<kp-page><p>new</p></kp-page>", page()).spec())).toBe("<p>new</p>");
    expect(run('<kp-edit target="k999"><p>x</p></kp-edit>', page()).problems().join()).toMatch(/k999/);
  });

  it("reuses the keys the model keeps, so selection and animations stay put", () => {
    const base = page();
    const button = keyOf(base, "Upgrade");
    const card = Object.keys(base.elements).find((k) => base.elements[k].children.includes(button)) as string;
    const stream = run(`<div class="card big"><button data-k="${button}">Upgrade</button></div>`, base, card);
    expect(textOf(stream.spec(), button)).toBe("Upgrade");
    expect(stream.spec().elements[card].props.class).toBe("card big");
  });

  it("stores theme changes on the root", () => {
    const stream = run('<kp-theme primary="#16a34a" radius="1rem" font="fraunces" primary2="x"></kp-theme>', page());
    expect(stream.spec().elements.root.props).toEqual({ primary: "#16a34a", radius: "1rem", font: "fraunces" });
  });

});

describe("a new screen that picks its own look", () => {
  it("takes the theme written before the first element", async () => {
    const { createDocumentStream } = await import("@/lib/html/stream");
    const { EMPTY_SPEC } = await import("@/lib/spec/types");
    const document = createDocumentStream(EMPTY_SPEC, null);
    document.push('<kp-theme theme="ink" primary="#22d3ee"></kp-theme><header data-section="header"><h1>Hi</h1></header>');
    document.end();
    const spec = document.spec();
    expect(spec.elements[spec.root].props).toMatchObject({ theme: "ink", primary: "#22d3ee" });
    expect(spec.elements[spec.root].children).toHaveLength(1);
    expect(document.problems()).toEqual([]);
  });
});
