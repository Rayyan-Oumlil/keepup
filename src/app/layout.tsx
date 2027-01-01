import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LanguageProvider } from "@/components/i18n/Language";
import { SiteAnalytics } from "@/components/SiteAnalytics";
import { requestLanguage } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n/translate";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/geist";
import "@fontsource/instrument-serif/400-italic.css";
import "./globals.css";

const TITLE = "Keepup: say it, watch it build";
const DESCRIPTION = "Say it and watch the screen build. Click a part, say what to change, take the React code.";

export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await requestLanguage());
  const [title, description] = [t(TITLE), t(DESCRIPTION)];
  return {
    metadataBase: new URL("https://keepup.rayyanoumlil.com"),
    title: { default: title, template: "%s · Keepup" },
    description,
    openGraph: { type: "website", siteName: "Keepup", title, description, url: "/" },
    twitter: { card: "summary_large_image" },
  };
}

export default async function Layout({ children }: { children: ReactNode }) {
  const language = await requestLanguage();
  return (
    <html lang={language}>
      <body>
        <LanguageProvider language={language}>{children}</LanguageProvider>
        {process.env.VERCEL && <SiteAnalytics />}
      </body>
    </html>
  );
}
