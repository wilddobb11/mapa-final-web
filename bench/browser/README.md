# Browser timing harness

`npm run bench:browser [-- --profile "dense 200"] [-- --target dist]` opens the built `dist/index.html` from `file://` in the installed Chrome (headless, temporary profile deleted afterwards) and times load, map generation, a cell edit, undo, pan/zoom, matrix scroll, reload and hide/show on the generated roles.
Run `npm run build` first (it builds when `dist/index.html` is missing). Only `--target dist` exists; `exe` is not implemented yet.
Add new actions in `runProfile` of `run.js`. Not part of `npm test` or the built page.
