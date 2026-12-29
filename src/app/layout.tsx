import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/geist";
import "@fontsource/instrument-serif/400-italic.css";
import "./globals.css";

const TITLE = "Keepup: say it, watch it build";
const DESCRIPTION = "Say it and watch the screen build. Click a part, say what to change, take the React code.";

export const metadata: Metadata = {
  metadataBase: new URL("https://keepup.rayyanoumlil.com"),
  title: { default: TITLE, template: "%s · Keepup" },
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Keepup", title: TITLE, description: DESCRIPTION, url: "/" },
  twitter: { card: "summary_large_image" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
