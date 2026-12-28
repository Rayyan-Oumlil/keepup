# Results

Measured 2026-12-27 on Windows 11, Node 22, installed Chrome.

## Checks that need no model

| Check | Result |
|---|---|
| Unit and integration tests | 245 passing |
| Coverage, `src/lib` | statements 94%, branches 87%, functions 96%, lines 97% |
| Browser tests against the production build | 49 passing |
| Exported projects (4 demo screens) | install, typecheck and build |

## With a real model

Claude Code on a Claude Pro plan: Opus 5.6 for new screens, Sonnet 5.6 for changes.

`npm run eval`: does the change land on what was meant, and only there? Each set is 40 short requests.

| Set | On target | First change (median, 9 in 10) | Finished (median, 9 in 10) |
|---|---|---|---|
| dev | 35/40 | 2.7 s, 5.9 s | 3.0 s, 6.7 s |
| held-out | 36/40 | 2.4 s, 4.6 s | 3.0 s, 6.2 s |

Most misses also changed a neighbour, such as all three buttons for "make the button a bit chunkier".

The word rules this replaced got 39/40 on the dev set, which they were written against, and 30/40 on the held-out set.

New screens (`npm run bench`, 6 prompts, Opus): first change median 1.7 s, slowest 6.3 s; whole page 13 to 35 s; 6 of 6 usable first time.

A conversation of eleven messy requests on a restaurant page (typos, French, "this one", "a bit bigger", two typed while drawing): all did what was asked; 2 to 3 s for small changes, 7 to 17 s for whole-page ones; no browser errors.

Earlier walkthrough, same app, with Haiku 5.5 for changes:

| Step | Result |
|---|---|
| Landing page from a sentence | first paint 2.6 s, complete 30 s, 151 elements |
| Screen from a picture | complete in 32 s, faithful to the picture |
| Fix with AI on a broken screen (4 problems) | 5.5 s; the check then found none |
| Change while still speaking (stand-in microphone) | visible 2.5 s after starting to speak |
| Exported project of a model-made screen | installs, typechecks, builds, looks like the preview |

## Not measured

| What | How to measure |
|---|---|
| A real microphone | press the microphone and talk |
| Speed with an API key instead of Claude Code | save a key, then `npm run bench` |
| Reliability over many hundreds of requests | use it; `npm run bench` for a sample |
| Design quality | show people two results side by side without labels and ask which they would ship |
