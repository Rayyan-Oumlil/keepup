# Keepup (working name)

**Describe a screen by typing or talking, watch it draw, click what you want changed, take the React code.**

Try it at [keepup.rayyanoumlil.com](https://keepup.rayyanoumlil.com), no account needed, or run it on your own computer as described below.

![One sentence becomes a page, then single parts are changed, restyled and read as code](docs/demo/keepup-demo.gif)

Recorded on the hosted site, which runs on a Claude plan; waiting for the model is played four times faster. [The same as a video](docs/demo/keepup-demo.mp4).

## What it does

- **Draws as the reply arrives.** The screen appears element by element instead of after a long wait.
- **Changes only what you point at.** Click a part and say what should be different. The rest cannot be altered.
- **Takes plain language.** Typos, French, "make it darker", "a bit bigger", "remove that section you just added".
- **Keeps every step.** Go back to any of them and try another direction.
- **Offers three versions** of a new screen, side by side, to pick from.
- **Holds several linked pages** in one screen: "add a contact page".
- **Shares a view-only link** to a screen (hosted site).
- **Speaks English and French.** It follows your browser, and the header switches.
- **Gives you real code.** React components with Tailwind classes, a runnable Vite project, or a folder inside your own app.
- **Is readable by your coding agent** through a read-only MCP server.

| Home | The studio |
|---|---|
| ![Home page](docs/screenshots/01-home.png) | ![A dashboard drawn from one sentence](docs/screenshots/02-studio.png) |
| **Pin several parts** | **The code** |
| ![Two numbered parts](docs/screenshots/03-pins.png) | ![React code of the screen](docs/screenshots/04-code.png) |

## Requirements

- Node.js 22 or newer
- Chrome or Edge (needed for voice input)
- A model: your Claude plan through Claude Code, or an API key. A scripted demo needs neither.

## Start

On Windows, double-click `start.cmd`. It installs and builds the first time, then opens http://127.0.0.1:3210.

On any system:

```
npm install
npm run build
npm start          # http://127.0.0.1:3210
```

## Choose a model

Settings opens by itself on the first run.

### Your Claude plan (no key)

Pick **Claude Code (your Claude plan, no key)**, press **Test connection**, then **Save**.

- You need Claude Code on this computer (the VS Code extension is enough), signed in with your plan.
- Every screen and edit counts against your plan's usage limits, which you share with your coding.
- For your own use only. Do not let other people use the app on your sign-in; use an API key for that.
- The program is started with no tools, settings, hooks or MCP servers, and API keys are removed from its environment, so your plan is what is used.
- One or two spare processes stay running for five minutes after use, so that replies start quickly.

### An API key

Pick a provider, paste its key, press **Test connection** to list the models it can use, then **Save**.

| Provider | New screens / changes (defaults) |
|---|---|
| Claude Code | `claude-opus-5-6` / `claude-sonnet-5-6` |
| Anthropic | `claude-opus-5-6` / `claude-haiku-5-5` |
| OpenAI | `gpt-6.2-sol` / `gpt-6-luna` |
| Google | `gemini-4-hydrogen` / `gemini-3.5-flash-lite` |
| OpenRouter, Groq, Cerebras | see Settings |
| Ollama, LM Studio, any OpenAI-compatible server | you type the model names |
| Demo | scripted, no AI, to try the app |

The key is stored in `data/settings.json` on this computer (ignored by git, not encrypted) and is never sent to the browser. Set a spend cap with your provider.

## Use it

A screen starts on the home page: type it or say it, press **Create**, or pick an example.

| To | Do |
|---|---|
| Make a screen | type it and press **Create**, or press the microphone and say it |
| Choose between designs | tick **Three versions**, press **Create**, then keep the one you like |
| Add a page | "add a pricing page"; the menu links and the tabs switch pages |
| Send it to someone | **Share**: a link to a read-only copy, which you can update or remove |
| Copy a look | **Add a picture**, or paste a screenshot into the box |
| Change one thing | click it, then say what to change |
| Change several | Shift+click up to five parts (or **Pin more**), then "make 1 bigger and 2 green" |
| Change anything else | click nothing and just ask |
| Adjust without the model | **Bigger**, **Smaller**, **Remove**, the one-press suggestions, or **Style** for theme, colour, fonts and corners |
| Resize | drag the screen's side edges to any width, or the history's edge to widen or hide it |
| Check phones | the three width buttons |
| Use the screen | **Try it** |
| Find problems | **Check** (accessibility and overflow), then **Fix with AI** |
| Go back | "undo", Ctrl+Z, or click any step in the history |
| Move the selection | arrow keys; Esc clears it |

A request typed while the screen is still drawing waits its turn.

## Get the code

| Way | What you get |
|---|---|
| **Code** tab | the React source, to read or copy |
| **Export → Copy React code** | one component, or the selected element |
| **Export → Write to folder** | one component per section plus `theme.css`, in a subfolder of the folder set in Settings. It only overwrites files it wrote before |
| **Export → Download project** | a Vite + React + Tailwind v4 app: `npm install && npm run dev` |
| **Export → Import HTML** | the other direction: paste existing markup and edit it here |

Your project needs Tailwind v4, the tokens in `theme.css`, `lucide-react`, and the fonts it imports.

### Coding agents (MCP)

```
claude mcp add keepup -- node C:\path\to\keepup\node_modules\tsx\dist\cli.mjs --tsconfig C:\path\to\keepup\tsconfig.json C:\path\to\keepup\scripts\mcp.ts
```

Then ask: "implement the Shop front screen from keepup". The server is read-only and works while the app is closed. Other MCP clients can run the same command.

## Know before you rely on it

- On a Claude plan a new screen starts drawing after a couple of seconds and takes up to about 40 seconds to finish. Half of small changes finish within about three seconds, nine in ten within seven. See [docs/RESULTS.md](docs/RESULTS.md).
- Voice has been tested with a stand-in microphone only. Chrome and Edge send audio to their own speech service.
- While you speak, each pause sends a draft request to the model.
- The version you run yourself has no login. It answers only on 127.0.0.1; do not put it on a network or a host. The hosted site is a separate mode with accounts and daily limits: 20 drawings a day without an account, 100 with one. A drawing that fails is not counted, and the app shows how many are left.
- The preview draws layout and style. It runs no JavaScript from the model, so menus and tabs are static and exported components have no logic.

## Documentation

| File | What it covers |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How it works, where things live, safety boundaries |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Scripts, tests, evaluation, settings, troubleshooting |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Design choices and why |
| [docs/RESULTS.md](docs/RESULTS.md) | What was measured |
