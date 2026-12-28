# Decisions

| # | Decision | Why |
|---|---|---|
| 1 | The model writes HTML with Tailwind classes, not a fixed set of JSON components | Twenty fixed components made every screen look alike and left no code to take away |
| 2 | Every sentence goes to the model; the app does not guess what it means | Word rules needed a patch for each new phrasing and got 30 of 40 unseen sentences right; the model gets 36. The price: a typed "remove this" takes a second or two |
| 3 | The design model draws a new screen; the edit model changes it | Quality where it is judged, speed where it is felt |
| 4 | With Claude Code the edit model is Sonnet, not Haiku | Its first change showed sooner (2.7 s against 4.1 s) with the same accuracy, and it follows a request better |
| 5 | Effort is set low; thinking is off on Haiku | Time to the first element is the product. Medium effort looked about the same and started up to 10 s later |
| 6 | The design instructions ask for a theme, real product mockups and varied layouts | Compared on four prompts: clearly better screens |
| 7 | What must always hold is enforced in code, not asked for in the prompt | A prompt is followed most of the time, not every time |
| 8 | With something selected, even "make the whole page green" changes only the selection | One rule that is easy to predict; Esc clears the selection |
| 9 | With pins, new content may be placed right before or after a pinned part | "Add a note under 1" has to work |
| 10 | A request typed while a screen is drawing waits in line; Send never turns into Stop | Otherwise the running one was cancelled without a trace |
| 11 | A new screen waits for the end of your sentence; only changes are drafted while you speak | A pause in speech should not buy a whole page |
| 12 | The preview runs no JavaScript from the model | Model output must not execute |
| 13 | Local files, no database, no accounts | One user, one machine; easy to back up |
| 14 | The key is kept in `data/settings.json`, not encrypted | Same protection as a `.env` file |
| 15 | Claude plan support runs the unmodified `claude -p` program; the sign-in token is never read | It is the supported way to use a plan |
| 16 | A spare Claude Code process is kept ready | First text went from about 3 s to about 1 s |
| 17 | Write to folder uses a subfolder and only overwrites its own files | It writes into a real project |
| 18 | The MCP server is read-only | An agent should not rewrite designs unasked |
| 19 | No sign-up, billing or share links yet | Each needs accounts, payments and a server; a dead button is worse than none |
