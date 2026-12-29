import { describe, expect, it } from "vitest";
import { linkProblem } from "@/components/account/linkProblem";
import { checkWords } from "@/components/studio/checkWords";
import { describeElement } from "@/components/studio/describe";
import { styleLabel } from "@/lib/theme/words";
import { build, findKey } from "./helpers";

const page = build('<main><h1>Prices</h1><p>For all</p><a href="#x">More</a><img alt="A cake"><article><h3>Pro</h3><button>Pick</button></article></main>');
const said = (type: string) => describeElement(page, findKey(page, type));

describe("words a visitor reads", () => {
  it("names a picked part without HTML terms", () => {
    expect(said("h1")).toBe("Heading “Prices”");
    expect(said("p")).toBe("Text “For all”");
    expect(said("a")).toBe("Link “More”");
    expect(said("img")).toBe("Picture “A cake”");
    expect(said("article")).toBe("Block “Pro”");
    expect(said("button")).toBe("Button “Pick”");
  });

  it("names a style change the way the menu does", () => {
    expect(styleLabel("theme", "clay")).toBe("Theme: Clay");
    expect(styleLabel("headingfont", "space-grotesk")).toBe("Heading font: Space Grotesk");
    expect(styleLabel("radius", "0")).toBe("Corners: Square");
    expect(styleLabel("primary", "#aa0000")).toBe("Main colour: #aa0000");
  });

  it("says why an email link did not work", () => {
    expect(linkProblem("")).toBeNull();
    expect(linkProblem("#access_token=x&type=signup")).toBeNull();
    expect(linkProblem("#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid")).toContain("expired");
    expect(linkProblem("#error=server_error&error_description=Something+broke")).toBe("Something broke");
  });

  it("explains a problem, and keeps the checker's words for one it does not know", () => {
    expect(checkWords({ id: "color-contrast", help: "Elements must meet minimum color contrast ratio thresholds (3 places)", impact: "serious", key: "a" })).toBe(
      "Some text is hard to read on its background (3 places)",
    );
    expect(checkWords({ id: "odd-rule", help: "Odd thing", impact: "minor", key: null })).toBe("Odd thing");
  });
});
