import { useT } from "../i18n/Language";
import type { Page } from "@/lib/spec/pages";

type Props = { pages: Page[]; shown: string | null; onPage: (id: string) => void };

/** Nothing for a screen with a single page. */
export function PageTabs({ pages, shown, onPage }: Props) {
  const t = useT();
  if (pages.length < 2) return null;
  return (
    <nav className="pages" aria-label={t("Pages")}>
      {pages.map((page) => (
        <button key={page.id} type="button" data-testid="page" aria-current={page.id === shown ? "page" : undefined} onClick={() => onPage(page.id)}>
          {page.name}
        </button>
      ))}
    </nav>
  );
}
