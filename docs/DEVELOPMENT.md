# Development

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on 127.0.0.1:3210 |
| `npm run build`, `npm start` | Production build and server |
| `npm run typecheck` | TypeScript, no output files |
| `npm test`, `npm run test:coverage` | Unit and integration tests |
| `npm run test:e2e` | Browser tests; build first, needs Chrome |
| `npm run eval` | Does each change land on what was meant? Uses the saved model |
| `npm run bench` | Speed of the saved model |
| `npm run verify:export -- <empty-dir>` | Exported projects really install and build |
| `npm run screenshots`, `npm run demo:video` | The pictures and the video in the README |
| `npm run mcp` | The MCP server on stdio |

`eval`, `bench`, `screenshots` and `demo:video` call a real model, so they use your plan or cost money.

## Tests

| Layer | Where | Model |
|---|---|---|
| Unit and integration | `tests/` | none; a fake Claude program and fake responses |
| Browser | `e2e/` | the scripted demo model, on port 3217 with its own data folder (`.e2e-data`) |
| Evaluation | `eval/` | the real one |

## Evaluation

`eval/cases-dev.json` and `eval/cases-heldout.json` hold 40 requests each, on the screens in `eval/screens.json`. A case names the element the request is about, and whether something was selected, hovered or changed last. It passes when something changed and nothing outside an acceptable element did.

```
npm run eval
npm run eval -- --set=heldout
npm run eval -- --model=claude-sonnet-5-6
```

Run it after any change to the prompt, the parser or the choice of model. Results are written to `eval/results/`.

## Settings

The Settings screen is the normal way. These variables are optional; copy `.env.example` to `.env.local` to use them. Saved settings win over them.

| Variable | Use |
|---|---|
| `MODEL_PROVIDER`, `MODEL_ID`, `EDIT_MODEL_ID`, `MODEL_BASE_URL` | Configure the model by file |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `CEREBRAS_API_KEY` | Keys |
| `RATE_LIMIT_PER_MINUTE`, `RATE_LIMIT_PER_DAY` | Limits on model requests (60 and 1000) |
| `CLAUDE_CODE_PATH` | Only if the Claude Code program is not found on its own |
| `KEEPUP_DATA_DIR` | Where projects and settings are stored (default `./data`) |

## Data

Everything you make is in `data/`: one JSON file per project, with its history, and `settings.json`. It is ignored by git. To back up, copy the folder.

## Screenshots and demo video

Both drive a running app, so start it on an empty data folder first:

```
npm run screenshots -- http://127.0.0.1:3210 docs/screenshots
npm run demo:video -- http://127.0.0.1:3210 docs/demo
```

`demo:video` also needs ffmpeg, on PATH or named in `FFMPEG`. It writes the MP4 and the GIF the README shows.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Port 3210 is in use | Close the other copy, or `npm start -- -p 3300` |
| "Claude Code was not found" | Install it, or set `CLAUDE_CODE_PATH` |
| "Claude Code is not signed in" | Open Claude Code and sign in with your plan |
| "Your Claude plan limit is reached" | Wait, or pick an API provider |
| Browser tests fail at once | Run `npm run build` first, and install Chrome |
| A change to the code does not show | `start.cmd rebuild` |
