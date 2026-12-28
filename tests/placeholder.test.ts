import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLACEHOLDER_SRC } from "@/lib/export/jsx";

describe("where a photo will go", () => {
  const svg = decodeURIComponent(PLACEHOLDER_SRC.replace("data:image/svg+xml,", ""));

  it("is drawn as a picture slot, not a blank box", () => {
    expect(svg).toContain("linearGradient");
    expect(svg).toContain('preserveAspectRatio="xMidYMid slice"');
  });

  it("looks the same in the preview and in the exported project", () => {
    expect(readFileSync("public/preview-runtime.js", "utf8")).toContain(`'${svg}'`);
  });
});
