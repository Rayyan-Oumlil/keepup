import type { Metadata } from "next";
import { requestLanguage } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n/translate";

export async function generateMetadata(): Promise<Metadata> {
  return { title: translator(await requestLanguage())("Page not found") };
}

export default async function NotFound() {
  const t = translator(await requestLanguage());
  return (
    <main className="section">
      <h1 className="display">{t("There is nothing here.")}</h1>
      <p className="hint">{t("The address may be mistyped, or the page has moved.")}</p>
      <a className="btn btn-solid" href="/">{t("Make a screen")}</a>
    </main>
  );
}
