import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { SharedView } from "@/components/share/SharedView";
import { isPublicSite } from "@/lib/publicSite";
import { readShare } from "@/lib/server/shares";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/** Once per request, for the title and the page. */
const load = cache(async (id: string) => (isPublicSite() ? readShare(id) : null));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const share = await load((await params).id);
  return { title: share?.name ?? "Page not found", robots: { index: false } };
}

export default async function Page({ params }: Props) {
  const share = await load((await params).id);
  if (!share) notFound();
  return <SharedView name={share.name} spec={share.spec} />;
}
