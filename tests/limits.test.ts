import { describe, expect, it } from "vitest";
import { createLimiter } from "@/lib/server/limits";

describe("createLimiter", () => {
  it("limits per client per minute and overall per day", () => {
    let time = 0;
    const limiter = createLimiter({ perMinute: 2, perDay: 4, now: () => time });
    expect(limiter.take("a").ok).toBe(true);
    expect(limiter.take("a").ok).toBe(true);
    expect(limiter.take("a").ok).toBe(false);
    expect(limiter.take("b").ok).toBe(true);
    time = 61_000;
    expect(limiter.take("a").ok).toBe(true);
    expect(limiter.take("c")).toMatchObject({ ok: false });
    time = 86_400_001;
    expect(limiter.take("c").ok).toBe(true);
  });
});
