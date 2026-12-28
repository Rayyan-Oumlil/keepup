import { describe, expect, it } from "vitest";
import { railWidth, screenWidth } from "@/lib/studio/sizes";

describe("draggable edges", () => {
  it("keeps the history readable, or hides it", () => {
    expect(railWidth(40)).toBe(0);
    expect(railWidth(100)).toBe(150);
    expect(railWidth(260.4)).toBe(260);
    expect(railWidth(900)).toBe(420);
  });

  it("keeps the screen between a phone and the room there is", () => {
    expect(screenWidth(100, 1200)).toBe(320);
    expect(screenWidth(743.6, 1200)).toBe(744);
    expect(screenWidth(2000, 1200)).toBe(1200);
    expect(screenWidth(500, 200)).toBe(320);
  });
});
