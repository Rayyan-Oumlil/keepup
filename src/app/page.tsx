import { App } from "@/components/App";
import { warmClaude } from "@/lib/model/claude";
import { settingsStore } from "@/lib/server/context";
import { publicSettings } from "@/lib/server/settings";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ p?: string | string[] }> };

/** Starts Claude Code now, so the first screen does not wait for it. A failure is reported when a screen is asked for. */
function warmUp(settings: Parameters<typeof warmClaude>[0]) {
  try {
    warmClaude(settings);
  } catch (error) {
    console.error(error);
  }
}

/** Only the public part of the settings reaches the browser, never the key. */
export default async function Page({ searchParams }: Props) {
  const { p } = await searchParams;
  const initialId = typeof p === "string" ? p : null;
  try {
    const settings = await settingsStore().load();
    if (settings?.provider === "claude-code") warmUp(settings);
    return <App initialSettings={settings && publicSettings(settings)} problem={null} initialId={initialId} />;
  } catch (error) {
    console.error(error);
    return <App initialSettings={null} problem={(error as Error).message} initialId={initialId} />;
  }
}
