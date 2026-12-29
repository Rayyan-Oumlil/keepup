import type { Issue } from "../Preview";

/** The checker writes for accessibility experts. These are the findings generated screens really have. */
const PLAIN: Record<string, string> = {
  "color-contrast": "Some text is hard to read on its background",
  "link-in-text-block": "A link looks the same as the text around it",
  "button-name": "A button has no name for screen readers",
  "link-name": "A link has no name for screen readers",
  "image-alt": "A picture has no description",
  label: "A field has no label",
  "select-name": "A list has no label",
  "heading-order": "Heading sizes skip a level",
  "scrollable-region-focusable": "A scrolling area cannot be reached with the keyboard",
};

/** What is wrong, in plain words, with the number of places when there are several. */
export function checkWords({ id, help }: Issue): string {
  const plain = PLAIN[id];
  return plain ? `${plain}${/ \(\d+ places\)$/.exec(help)?.[0] ?? ""}` : help;
}
