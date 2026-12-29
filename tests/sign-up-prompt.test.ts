import { describe, expect, it } from "vitest";
import { accountPrompt } from "@/lib/signUpPrompt";

const refused = (status: number, error: string) => Response.json({ error }, { status });

describe("the account box after a refused request", () => {
  it("tells a guest why it opened", async () => {
    const response = refused(401, "You have used today's free changes.");
    expect(await accountPrompt(response, false)).toEqual({ mode: "up", reason: "You have used today's free changes." });
    expect(await response.json()).toEqual({ error: "You have used today's free changes." });
  });

  it("asks someone whose session ended to sign in, not to create an account", async () => {
    expect(await accountPrompt(refused(401, "Sign in again to keep going."), true)).toEqual({ mode: "in", reason: "Sign in again to keep going." });
  });

  it("stays closed for any other answer", async () => {
    expect(await accountPrompt(refused(429, "Come back tomorrow."), false)).toBeNull();
    expect(await accountPrompt(new Response("ok"), false)).toBeNull();
  });
});
