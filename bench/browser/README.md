# Browser timing harness

`npm run bench:browser [-- --profile "dense 200"] [-- --target dist]` opens the built `dist/index.html` from `file://` in the installed Chrome (headless, temporary profile deleted afterwards) and times load, map generation, a cell edit, undo, pan/zoom, matrix scroll, reload and hide/show on the generated roles.
The command builds the page first. The map is measured on "Relaciones" and the edits on "Matriz", one view at a time as on screen. It ends with an error code if an action failed. Only `--target dist` exists; `exe` is not implemented yet.
Add new actions in `runProfile` of `run.js`. Not part of `npm test` or the built page.
The harness waits for the startup to finish (file input present, loading overlay gone) before the first action and after the reload.
To see an autosave inside a run, it shortens every `setTimeout`/`setInterval` delay of 60 s or more by 10 (1 minute becomes 6 s) on the page, before and after the reload; this changes timing only for those long timers.
Reload and restore does not read `localStorage`: it polls IndexedDB (database `friends`, store `roles`, read-only) until the loaded role is stored, reloads, and checks that the same role name and character count are shown again; the time reported is reload to usable.
Steps are bounded by `BENCH_STEP_TIMEOUT_MS` (default 3 minutes).
