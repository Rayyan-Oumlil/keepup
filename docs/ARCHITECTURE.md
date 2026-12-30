# Architecture

## Flow

```
microphone / keyboard
  -> "undo", "redo" and "stop" are read by the app; every other sentence goes to the model
  -> POST /api/generate {utterance, spec, scope, pins, pointer, recent, images}
  -> the model streams HTML
  -> parser + allowlist -> new immutable element tree (only inside the scope)
  -> postMessage -> sandboxed iframe (keyed DOM updates)
  -> history (one entry per request) -> autosave to data/projects
  -> export: JSX components, Vite project, folder, MCP
```

In backend terms: the tree is the database, the reply is a stream of writes, the parser is authorization plus schema validation, the history is an append-only log, and the iframe is a read replica that only renders.

## The one rule

**The model interprets; the code guarantees.** No rule in the app guesses what a sentence means. The code keeps only what must always hold:

| Guarantee | Where |
|---|---|
| A selection is the boundary: nothing outside it changes | `lib/html/stream.ts` |
| Switching between light and dark keeps fonts, corners and colour, and stays readable | `lib/theme/apply.ts` |
| A reply cannot blank the screen | `lib/session/runTurn.ts` |
| No request is lost: while one draws, the next waits | `lib/session/controller.ts` |
| Model output never executes | `lib/html/`, `api/preview` |

## Where things live

| Path | Job |
|---|---|
| `src/lib/html/` | Allowlist, streaming parser, scoped edits, serialize, sanitize |
| `src/lib/spec/` | The element tree and its size limits |
| `src/lib/history/` | The tree of steps: undo, redo, branches |
| `src/lib/session/` | Turns, streaming, the waiting line, drafts, autosave |
| `src/lib/model/` | Providers, prompt, choice of model, key test, demo model |
| `src/lib/model/claude/` | Running Claude Code, and the pool of ready processes |
| `src/lib/edit/` | The one-press Bigger, Smaller and Remove |
| `src/lib/theme/` | Design tokens shared by preview and export |
| `src/lib/export/` | JSX, components, Vite project, write to folder |
| `src/lib/server/` | Settings, projects, atomic files, host and origin checks, limiter, shares |
| `src/lib/i18n/` | English and French; the English text is its own key |
| `src/components/share/` | The Share box and the read-only view at `/s/<id>` |
| `supabase/migrations/` | Hosted database: accounts, projects, daily allowance, shares |
| `src/lib/mcp/` | Read-only tools for coding agents |
| `src/lib/voice/`, `src/lib/studio/`, `src/lib/demo/` | Speech drafts, panel sizes, the home page animation |
| `src/components/home/` | Home page: prompt box, demo, examples, saved screens |
| `src/components/studio/` | Top bar, history, dock, code view, checks |
| `src/components/ui/` | Icons, dialogs, menus, resize handles |
| `src/components/App.tsx` | `/` is home, `/?p=<id>` is one screen; Back and reload work |
| `src/app/styles/` | The app's own look. Designed screens never see it |
| `public/preview-runtime.js` | Draws the tree inside the frame |

## HTTP routes

| Route | Job |
|---|---|
| `POST /api/generate` | Streams the model's reply as text; rate limited |
| `GET /api/preview` | The empty sandboxed page, with a fresh CSP nonce |
| `GET /api/vendor/[file]` | A fixed list of scripts and fonts for that page |
| `/api/projects`, `/api/projects/[id]`, `/api/projects/recent` | Saved screens |
| `/api/settings`, `/api/settings/test` | Model settings and connection test |
| `POST /api/export`, `POST /api/export/write` | Zip download, write to folder |
| `POST /api/share`, `DELETE /api/share` | Make, update or remove a view-only link (hosted site) |
| `/s/<id>` | The read-only copy behind a link |

## Pages and versions

- **Pages live in one tree.** A top-level element with `data-page` shows on that page only, an unmarked one (menu, footer) on all of them (`lib/spec/pages.ts`). History, saving, export and sharing need to know nothing about pages. A link `#contact` opens the page named Contact.
- **Three versions** are three ordinary requests run side by side (`lib/session/versions.ts`); each counts against the daily allowance. Nothing is kept until one is picked.

## The hosted site

A second build mode (`NEXT_PUBLIC_KEEPUP_PUBLIC=1`): accounts and saved screens in a database (Supabase's API), no Settings screen, the model set by the server.

- **The web pages and the model run apart.** With `KEEPUP_BACKEND_URL` set, `/api/generate` passes the request on to a server that runs the same app, which holds the model sign-in, the prompt and the counting. Deploy in this order: database migrations, that server, then the web pages.
- **The allowance is counted in the database**, by functions that need the server's secret: 20 drawings a day for a guest, 400 for all guests, 100 for an account, 800 in total. A drawing that fails is given back.
- **A share is a copy** of one screen, not a way into the project. Its maker's browser holds the key that updates or removes it, and it is sanitised again when read.

## Edit protocol

| Situation | The model replies with |
|---|---|
| Empty screen | plain HTML, drawn element by element |
| Something selected | the replacement for that element; it swaps in only when closed |
| Nothing selected | `<kp-edit target="kN" mode="...">`, `<kp-theme>` or `<kp-page>` |
| Several parts pinned | one `<kp-edit>` per pinned part; anything else is refused |

A reply that is refused or unusable is retried once, with the reason.

## What "this" and "it" mean

A selection is the answer. Without one, the request carries two hints, the element under the pointer and the element changed last, and the model decides.

## Pins

Shift+click (or "Pin more") picks up to five parts, numbered in click order, so a sentence can use the numbers. The parser accepts changes only inside the pinned subtrees. New content may be placed right before or after a pin ("add a note under 1").

## Models

| Request | Model |
|---|---|
| Empty screen, or a reference picture | the design model |
| Anything that changes an existing screen | the edit model |

The words of the request play no part in the choice. Reasoning is set as low as each model accepts. With the Claude Code provider the same prompts go to `claude -p` on this computer instead of an API. For Claude Opus and Sonnet 5.5 and later through the API, server-side `fallbacks: "default"` is on: if a safety check declines a request, the provider retries it on another model and bills that model.

## Safety boundaries

- **A prompt is not a permission.** "Only change X" will sometimes be ignored, so the parser enforces it.
- **Model HTML never reaches `innerHTML`.** It becomes a tree of allowed tags and attributes, and the frame builds DOM nodes from that.
- **The frame has no origin.** `sandbox="allow-scripts"` without `allow-same-origin`, plus a CSP with a nonce and `connect-src 'none'`: it cannot read the app, the key or the network.
- **The version you run yourself only answers loopback host names**, so a website that points its domain at 127.0.0.1 gets 403.
- **The saved key is only reused for the provider and address it was entered for.**
- **Saved and imported trees are sanitised again** before export. A file on disk is not trusted.

## Subtle points

- **Replacements are buffered**, so a half-written element never flickers in, and a cut-off replacement changes nothing. A new screen or added section keeps what arrived, and says it was cut off.
- **A failure is not markup.** The server appends it to the text stream after a NUL byte that model text is stripped of (`lib/session/wire.ts`). As a tag, it was swallowed when a reply stopped inside another tag.
- **Element keys are stable** when the model keeps `data-k`, so selection and repainting survive an edit.
- **Saving never overwrites another window.** Each project counts its history writes; a write based on an older count gets a 409 and that window stops saving. A window's retry of its own lost write is accepted.
- **Saving survives failure and switching.** Failed writes are retried, leaving a project records the half-drawn screen, and a project is not reopened while its last change is still unwritten.
- **Provider errors vanish from `textStream`** in the AI SDK. Read the full stream.
