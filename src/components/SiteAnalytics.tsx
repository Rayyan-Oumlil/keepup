"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/** Counts the page, never the query or a share id: whoever has one can open the project. */
function pageOnly(event: BeforeSendEvent): BeforeSendEvent {
  const { origin, pathname } = new URL(event.url);
  return { ...event, url: `${origin}${pathname.replace(/^\/s\/[^/]+/, "/s/[id]")}` };
}

export function SiteAnalytics() {
  return <Analytics beforeSend={pageOnly} />;
}
