const MINUTE = 60_000;
const DAY = 86_400_000;

export type Take = { ok: true } | { ok: false; reason: string };

type Options = { perMinute: number; perDay: number; now?: () => number };

/**
 * In-memory limiter. It is per server instance, so on serverless hosting it is a
 * speed bump only: also set a hard spend cap with the model provider.
 */
export function createLimiter({ perMinute, perDay, now = Date.now }: Options) {
  const recent = new Map<string, readonly number[]>();
  let dayStart = now();
  let dayCount = 0;

  return {
    take(client: string): Take {
      const time = now();
      if (time - dayStart >= DAY) {
        dayStart = time;
        dayCount = 0;
        recent.clear();
      }
      if (dayCount >= perDay) return { ok: false, reason: "Daily request cap reached. Try again tomorrow." };
      const hits = (recent.get(client) ?? []).filter((t) => time - t < MINUTE);
      if (hits.length >= perMinute) return { ok: false, reason: "Too many requests. Wait a minute." };
      recent.set(client, [...hits, time]);
      dayCount += 1;
      return { ok: true };
    },
  };
}
