import type { MiniKind } from "./Minis";

export type Example = { kind: MiniKind; chip: string; title: string; prompt: string };

/** The same sentences are on the chips, the cards and the gallery. */
export const EXAMPLES: Example[] = [
  { kind: "landing", chip: "Landing page", title: "App landing page", prompt: "A landing page for my focus timer app" },
  { kind: "dashboard", chip: "Dashboard", title: "Sales dashboard", prompt: "A sales dashboard for a small online shop" },
  { kind: "pricing", chip: "Pricing page", title: "Pricing page", prompt: "A pricing page with three plans" },
  { kind: "signin", chip: "Sign-in screen", title: "Sign-in screen", prompt: "A sign-in screen for a banking app" },
];

export const SURPRISES = [
  "A booking page for a small yoga studio",
  "A settings page for a podcast app",
  "A landing page for a neighbourhood bakery that takes pre-orders",
  "A dashboard for a small delivery company",
  "An onboarding screen for a language learning app",
  "A portfolio for a photographer",
];
