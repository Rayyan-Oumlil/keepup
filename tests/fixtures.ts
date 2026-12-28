import { fromComponents, type ComponentScreen } from "../eval/convert";
import screens from "./component-screens.json";

export const demo = (name: keyof typeof screens) => fromComponents(screens[name] as unknown as ComponentScreen);

export const pricing = fromComponents({
  root: "page",
  elements: {
    page: { type: "Stack", props: { direction: "vertical" }, children: ["title", "plans"] },
    title: { type: "Heading", props: { text: "Pricing", level: "h1" }, children: [] },
    plans: { type: "Grid", props: { columns: 2 }, children: ["free", "pro"] },
    free: { type: "Card", props: { title: "Free" }, children: ["freeBtn"] },
    freeBtn: { type: "Button", props: { label: "Start" }, children: [] },
    pro: { type: "Card", props: { title: "Pro" }, children: ["proBtn"] },
    proBtn: { type: "Button", props: { label: "Upgrade" }, children: [] },
  },
});

export function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}
