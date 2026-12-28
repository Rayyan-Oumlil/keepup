import { ROOT_KEY, type Spec } from "@/lib/spec/types";
import { FONTS, fontsUsed } from "@/lib/theme/css";
import { MARKER, screenFiles } from "./components";
import { themeStylesheet } from "./theme";
import { EXPORT_VERSIONS } from "./versions";

const TOOLING = ["@tailwindcss/vite", "@vitejs/plugin-react", "tailwindcss", "vite", "typescript", "@types/react", "@types/react-dom"];

const pick = (names: string[]) =>
  Object.fromEntries(
    names.map((name) => {
      if (!EXPORT_VERSIONS[name]) throw new Error(`No pinned version for ${name}`);
      return [name, EXPORT_VERSIONS[name]];
    }),
  );

const TSCONFIG = {
  compilerOptions: {
    target: "es2023", lib: ["es2023", "dom"], module: "esnext", moduleResolution: "bundler",
    jsx: "react-jsx", strict: true, noEmit: true, skipLibCheck: true,
  },
  include: ["src"],
};

const lines = (...rows: string[]) => `${rows.join("\n")}\n`;

/** A small Vite app that renders the designed screen and runs as is. */
export function buildProjectFiles(spec: Spec): Record<string, string> {
  const theme = spec.elements[spec.root || ROOT_KEY]?.props ?? {};
  const fonts = fontsUsed(theme).map((name) => FONTS[name].package).filter((p): p is NonNullable<typeof p> => p !== null);
  const manifest = {
    name: "keepup-export",
    private: true,
    type: "module",
    scripts: { dev: "vite", build: "tsc --noEmit && vite build", preview: "vite preview" },
    dependencies: pick(["react", "react-dom", "lucide-react", ...fonts]),
    devDependencies: pick(TOOLING),
  };
  const components = Object.entries(screenFiles(spec)).map(([name, source]) => [`src/components/${name}`, source]);

  return {
    "package.json": `${JSON.stringify(manifest, null, 2)}\n`,
    "tsconfig.json": `${JSON.stringify(TSCONFIG, null, 2)}\n`,
    "index.html": lines(
      "<!doctype html>", '<html lang="en">', "  <head>", '    <meta charset="utf-8" />',
      '    <meta name="viewport" content="width=device-width, initial-scale=1" />', "    <title>Keepup export</title>", '    <link rel="icon" href="data:," />',
      "  </head>", "  <body>", '    <div id="root"></div>', '    <script type="module" src="/src/main.tsx"></script>',
      "  </body>", "</html>",
    ),
    "vite.config.ts": lines(
      'import tailwindcss from "@tailwindcss/vite";', 'import react from "@vitejs/plugin-react";',
      'import { defineConfig } from "vite";', "", "export default defineConfig({ plugins: [react(), tailwindcss()] });",
    ),
    "src/main.tsx": lines(
      'import { createRoot } from "react-dom/client";', 'import App from "./App";', 'import "./theme.css";', "",
      'createRoot(document.getElementById("root")!).render(<App />);',
    ),
    "src/App.tsx": lines(
      `// ${MARKER}.`, 'import Screen from "./components/Screen";', "", "export default function App() {",
      "  return <Screen />;", "}",
    ),
    "src/css.d.ts": lines('declare module "*.css";', 'declare module "@fontsource-variable/*";'),
    "src/theme.css": themeStylesheet(theme),
    ...Object.fromEntries(components),
    "README.md": lines(
      "# Keepup export", "", "```", "npm install", "npm run dev", "```", "",
      "Components are in `src/components`. Design tokens are in `src/theme.css`.",
    ),
  };
}
