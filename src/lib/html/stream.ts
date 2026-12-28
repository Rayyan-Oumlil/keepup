import { Parser } from "htmlparser2";
import { LIMITS } from "@/lib/spec/limits";
import { parentOf, subtreeKeys } from "@/lib/spec/graph";
import { isEmptySpec, ROOT_KEY, type Spec } from "@/lib/spec/types";
import { themeProps } from "@/lib/theme/apply";
import { cleanAttributes, SKIPPED, TAGS, THEME_TOKENS, VOID } from "./allow";
import { createDocument } from "./document";
import { tidyWhitespace } from "./whitespace";

/** Where the next top-level element of the reply goes. */
type Place =
  | { kind: "insert"; parent: string; at: number }
  | { kind: "replace"; target: string }
  | { kind: "page" }
  | { kind: "none" };

type Frame =
  | { kind: "node"; key: string; live: boolean; place?: Place }
  | { kind: "op"; place: Place }
  | { kind: "pass" }
  | { kind: "skip" };

const END = Number.POSITIVE_INFINITY;

/**
 * Turns a model reply, chunk by chunk, into the next screen. With a scope or with
 * pins, only those elements can be changed; that is enforced here, not by the model.
 */
export function createDocumentStream(base: Spec, scope: string | null, pins: readonly string[] = []) {
  const document = createDocument(base);
  const picked = scope ? [scope] : pins;
  const inScope = picked.length ? new Set(picked.flatMap((key) => [...subtreeKeys(base, key)])) : null;
  const problems = new Set<string>();
  const stack: Frame[] = [];
  /** New element key to the old key it should take over once its subtree is complete. */
  const wanted = new Map<string, string>();
  let replacing: { target: string; reusable: Set<string> } | null = null;
  let skipping = 0;
  let applied = 0;
  let dirty = false;
  let ending = false;

  const fallback: Place = scope
    ? { kind: "replace", target: scope }
    : isEmptySpec(base)
      ? { kind: "insert", parent: ROOT_KEY, at: END }
      : { kind: "none" };
  const top: { place: Place } = { place: fallback };

  const changed = () => {
    applied += 1;
    dirty = true;
  };
  const refuse = (reason: string): Frame => {
    problems.add(reason);
    skipping += 1;
    return { kind: "skip" };
  };
  const nodeFrames = () => stack.filter((f): f is Extract<Frame, { kind: "node" }> => f.kind === "node");
  const holder = () => [...stack].reverse().find((f) => f.kind === "op") as Extract<Frame, { kind: "op" }> | undefined;

  function openEdit(attributes: Record<string, string>): Frame {
    const { target = "", mode = "replace", ...rest } = attributes;
    const element = document.get(target);
    if (!element) return refuse(`there is no element "${target}"`);
    if (inScope && !inScope.has(target)) return refuse(`${target} is outside the selection`);
    if (target === ROOT_KEY && mode !== "append" && mode !== "prepend") {
      return refuse("the root only takes append or prepend");
    }
    const parent = parentOf(document.spec(), target);
    const index = parent ? (document.get(parent)?.children.indexOf(target) ?? 0) : 0;
    const op = (place: Place): Frame => ({ kind: "op", place });
    switch (mode) {
      case "replace":
        return op({ kind: "replace", target });
      case "append":
        return op({ kind: "insert", parent: target, at: END });
      case "prepend":
        return op({ kind: "insert", parent: target, at: 0 });
      case "before":
      case "after":
        return parent ? op({ kind: "insert", parent, at: index + (mode === "after" ? 1 : 0) }) : refuse(`${target} has no parent`);
      case "remove":
        document.remove(target);
        changed();
        return op({ kind: "none" });
      case "attrs": {
        document.write(target, { ...element, props: { ...element.props, ...cleanAttributes(rest) } });
        changed();
        return op({ kind: "none" });
      }
      default:
        return refuse(`unknown mode "${mode}"`);
    }
  }

  function setTheme(attributes: Record<string, string>): Frame {
    if (inScope) return refuse("the theme cannot change while an element is selected");
    const root = document.get(ROOT_KEY);
    const tokens = Object.entries(attributes).filter(
      ([name, value]) => Object.hasOwn(THEME_TOKENS, name) && THEME_TOKENS[name].test(value),
    );
    if (root && tokens.length) {
      const asked = Object.fromEntries(tokens);
      // The first theme of a new screen is the model's to choose in full.
      const props = isEmptySpec(base) ? { ...root.props, ...asked } : themeProps(root.props, asked);
      document.write(ROOT_KEY, { ...root, props });
      changed();
    }
    return { kind: "pass" };
  }

  function openPage(): Frame {
    if (inScope) return refuse("cannot replace the page while an element is selected");
    return { kind: "op", place: { kind: "page" } };
  }

  /** Creates the element for a top-level tag, in the place the reply is writing to. */
  function openTopLevel(tag: string, attributes: Record<string, string>): Frame {
    const owner = holder() ?? top;
    let place = owner.place;
    if (place.kind === "page") {
      document.get(ROOT_KEY)?.children.forEach((c) => document.discard(c));
      document.setChildren(ROOT_KEY, []);
      place = owner.place = { kind: "insert", parent: ROOT_KEY, at: END };
    }
    if (place.kind === "none") {
      return refuse('wrap changes to an existing screen in <kp-edit target="..."> or <kp-page>');
    }
    if (place.kind === "replace") {
      if (!document.get(place.target)) return refuse(`there is no element "${place.target}"`);
      replacing = { target: place.target, reusable: subtreeKeys(document.spec(), place.target) };
    }
    const key = createNode(tag, attributes, place.kind === "replace");
    if (!key) return refuse("the page is too large");
    if (place.kind === "insert") {
      if (!document.insert(place.parent, key, place.at)) return refuse("the page is too large");
      owner.place = { ...place, at: place.at + 1 };
      changed();
      return { kind: "node", key, live: true };
    }
    return { kind: "node", key, live: false, place };
  }

  function createNode(tag: string, attributes: Record<string, string>, isRoot: boolean): string | null {
    const key = document.create(tag, cleanAttributes(attributes));
    if (!key || !replacing) return key;
    const claimed = new Set(wanted.values());
    const asked = attributes["data-k"];
    const keep = asked && replacing.reusable.has(asked) ? asked : isRoot ? replacing.target : null;
    if (keep && !claimed.has(keep)) wanted.set(key, keep);
    return key;
  }

  function open(name: string, attributes: Record<string, string>): Frame {
    if (skipping || SKIPPED.has(name)) {
      skipping += 1;
      return { kind: "skip" };
    }
    const inNode = nodeFrames().length > 0;
    if (!inNode && name === "kp-edit") return openEdit(attributes);
    if (!inNode && name === "kp-theme") return setTheme(attributes);
    if (!inNode && name === "kp-page") return openPage();

    const tag = TAGS.get(name);
    if (!tag || nodeFrames().length >= LIMITS.depth) return { kind: "pass" };
    const parent = nodeFrames().at(-1);
    if (!parent) return openTopLevel(tag, attributes);

    const key = createNode(tag, attributes, false);
    if (!key || !document.insert(parent.key, key)) return refuse("the page is too large");
    dirty ||= parent.live;
    return { kind: "node", key, live: parent.live };
  }

  /** A buffered replacement is swapped in only when the model actually closed it. */
  function commitReplacement(key: string, truncated: boolean) {
    const done = replacing;
    replacing = null;
    if (!done) return;
    const placed = truncated ? null : document.replace(done.target, key, wanted);
    wanted.clear();
    if (!placed) return document.discard(key);
    const index = document.get(placed.parent)?.children.indexOf(placed.key) ?? 0;
    const owner = holder() ?? top;
    owner.place = { kind: "insert", parent: placed.parent, at: index + 1 };
    changed();
  }

  function close(name: string, implied: boolean) {
    const frame = stack.pop();
    if (!frame) return;
    if (frame.kind === "skip") skipping -= 1;
    if (frame.kind !== "node") return;
    tidyWhitespace(document, frame.key);
    if (frame.place?.kind === "replace") commitReplacement(frame.key, ending && implied && !VOID.has(name));
  }

  function text(value: string) {
    if (skipping) return;
    const node = nodeFrames().at(-1);
    if (!node) return;
    const element = document.get(node.key);
    if (!element) return;
    if (document.appendText(node.key, value, element.type === "pre" || element.type === "textarea")) {
      dirty ||= node.live;
    } else problems.add("the page is too large");
  }

  const parser = new Parser(
    {
      onopentag: (name, attributes) => void stack.push(open(name, attributes)),
      ontext: text,
      onclosetag: close,
    },
    { recognizeSelfClosing: true },
  );

  const feed = (action: () => void) => {
    dirty = false;
    action();
    return dirty;
  };

  return {
    /** True when what is on screen changed. */
    push: (chunk: string) => feed(() => parser.write(chunk)),
    end: () =>
      feed(() => {
        ending = true;
        parser.end();
      }),
    spec: () => document.spec(),
    problems: () => [...problems],
    applied: () => applied,
  };
}
