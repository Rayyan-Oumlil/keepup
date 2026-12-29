import { afterEach, describe, expect, it, vi } from "vitest";
import { visitorAddress } from "@/lib/server/account";
import { forwardGeneration } from "@/lib/server/forward";

const request = (headers: Record<string, string>) =>
  new Request("https://site.test/api/generate", { method: "POST", body: "{}", headers });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("leaving the model to a second server", () => {
  it("sends the visitor's address along with the secret", async () => {
    vi.stubEnv("KEEPUP_GUEST_SECRET", "s");
    const send = vi.fn().mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", send);
    await forwardGeneration(request({ "x-real-ip": "1.2.3.4", authorization: "Bearer t" }), "https://back.test");
    const [url, init] = send.mock.calls[0];
    expect(url).toBe("https://back.test/api/generate");
    expect(init.headers.get("x-keepup-visitor")).toBe("1.2.3.4");
    expect(init.headers.get("authorization")).toBe("Bearer t");
  });

  it("believes a forwarded address only with the secret", () => {
    vi.stubEnv("KEEPUP_GUEST_SECRET", "s");
    const claimed = { "x-real-ip": "9.9.9.9", "x-keepup-visitor": "1.2.3.4" };
    expect(visitorAddress(request({ ...claimed, "x-keepup-proxy": "s" }))).toBe("1.2.3.4");
    expect(visitorAddress(request({ ...claimed, "x-keepup-proxy": "wrong" }))).toBe("9.9.9.9");
  });
});
