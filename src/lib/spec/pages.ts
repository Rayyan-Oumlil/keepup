/**
 * Several pages live in one tree: a top-level element marked `data-page` shows on that page
 * only, and an unmarked one (the menu, the footer) on all of them. History, saving, export
 * and sharing therefore need to know nothing about pages.
 */
import type { Spec } from "./types";

export type Page = { id: string; name: string };

/** "Notre équipe" and "#notre-equipe" are the same page. */
export const pageId = (name: string): string =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const pageOf = (spec: Spec, key: string): string => pageId(spec.elements[key]?.props["data-page"] ?? "");

/**
 * The top-level elements in reading order: what all pages share above, the pages, what they
 * share below. A page added at the very end must not land under the footer.
 */
export function topLevel(spec: Spec): string[] {
  const keys = spec.elements[spec.root]?.children ?? [];
  const first = keys.findIndex((key) => pageOf(spec, key));
  if (first < 0) return keys;
  const rest = keys.slice(first);
  return [...keys.slice(0, first), ...rest.filter((key) => pageOf(spec, key)), ...rest.filter((key) => !pageOf(spec, key))];
}

/** The pages in the order they appear. Empty for a screen that is a single page. */
export function pagesOf(spec: Spec): Page[] {
  const names = new Map<string, string>();
  for (const key of topLevel(spec)) {
    const id = pageOf(spec, key);
    if (id && !names.has(id)) names.set(id, spec.elements[key].props["data-page"].trim());
  }
  return [...names].map(([id, name]) => ({ id, name }));
}

/** The page to show when `wanted` is asked for: itself, or the first one. */
export const shownPage = (spec: Spec, wanted: string | null): Page | null => {
  const pages = pagesOf(spec);
  return pages.find((page) => page.id === wanted) ?? pages[0] ?? null;
};

/** The page a link inside the screen leads to, if it is one of its pages. */
export const linkedPage = (spec: Spec, href: string): Page | null => {
  let name = href.replace(/^#\/?/, "");
  try {
    name = decodeURIComponent(name);
  } catch {
    // Not an encoded name: use it as written.
  }
  return href.startsWith("#") ? (pagesOf(spec).find((page) => page.id === pageId(name)) ?? null) : null;
};

/** The screen as one page shows it. */
export function pageView(spec: Spec, wanted: string | null): Spec {
  const page = shownPage(spec, wanted);
  if (!page) return spec;
  const root = spec.elements[spec.root];
  const children = topLevel(spec).filter((key) => [page.id, ""].includes(pageOf(spec, key)));
  return { ...spec, elements: { ...spec.elements, [spec.root]: { ...root, children } } };
}
