# CLAUDE.md

## Project requirements

Local relationship-map app ("friends"): per-role adjacency matrix of characters shown as a force-directed node map. PC first (single `index.html`, opens by double click, also packaged as a Windows `.exe`), phone later. Vite + plain JavaScript, `@supabase/supabase-js` as the only runtime dependency (accounts). UI text in Spanish; code and docs in English.

Read in this order: `docs/progress.md` (current state) and `docs/project.md` (how the app works). `docs/history.md` keeps the finished designs, plans, logs and the source spec; later ones override earlier ones. It is very large: search it for the heading needed, do not read it whole.

`docs/README.md` indexes the documents. Keep `docs/pending-checks.md` (what the user has not tried), `docs/testing.md` (tests carried out), `docs/conversations.md` (summary of each session) and `docs/project.md` up to date.

## Handover

All planned work is complete and on `master` (2026-12-26), up to attributes with colored categories, search suggestions, fading of far lines and the drawing interface. The map-first interface is included. This repository, `wilddobb11/mapa-final-web` (public), is where the work goes on. On the branch `cloud`: accounts and roles in the cloud, in five phases, design and plans in `docs/superpowers/`. Phase 1 ("Mis roles") is built and approved; phase 2 (accounts) is built and approved, phase 3 (roles in the cloud) too, phase 4 (the `.exe` with accounts) is built, not tried yet by the user, and phase 5 (opening to the public, as "Constelarol") is approved, with tasks 1 to 4 of its plan built and task 5 to do with the user. The `.exe` file is never uploaded (user). Since 2026-12-27 the published page is for others to evaluate. The accounts are built against a local Supabase (`docs/server.md`); the published page and the `.exe` are connected to the user's test project: the `.exe` is not for handing out until phase 5. Never run the checks of the server against that project. The built page is on GitHub Pages (branch `gh-pages`, only what `npm run build` leaves in `dist/`), updated with each visible result; the branch `cloud` was pushed at the user's request (2026-12-27); push again only when asked. Do not change approved behavior without the user's authorization. Any expansion starts as new work: agree it with the user, then give it its own design and plan under `docs/superpowers/`; when it is finished, move them into `docs/history.md`.

- Commands: `npm test`, `npm run test:browser` (builds and checks the page in headless Chrome), `npm run server` with `npm run test:server` and `npm run test:accounts` (accounts, on a local Supabase; needs Docker), `npm run test:backup` (empties that local server), `npm run build:site` and `npm run backup` (the real page and its backups, `docs/server.md`), `npm run test:program` (the real `.exe`, a copy with its own data; the program must be closed), `npm run build` (browser version), `npm run build:exe` (needs .NET 10 SDK, output in `release/`), `npm run bench` (Node timings and memory of the model and layout on generated large roles, run one profile at a time, see `bench/bench.js`), `npm run bench:browser` (builds, then the same in headless Chrome on the built page, temporary profile, see `bench/browser/README.md`).
- Work here: branch `master` of `wilddobb11/mapa-final-web`; new work goes on its own branch and reaches `master` only when the user says so. Push only when the user asks. The private repository `wilddobb11/friends` is the backup of the version before the map-first interface: never push to it.
- This repository is public: no personal data in files or commits, and commit with the GitHub noreply address.
- Commit after the user approves the work. Reply to the user in Spanish.
- The user's real lists are not in the repository: they live in the app (`%LOCALAPPDATA%\friends` for the exe, browser storage for `index.html`). Never delete that data; tests must not touch it without restoring it.
- `.superpowers/` holds local, git-ignored working files of the plans (task reports, progress ledgers, review diffs).

## Working rules

- Use the latest stable versions of libraries.
- Never overengineer: build only what the requirements ask for.
- Keep the structure clean and simple.
- Do not add extra features without asking first.
- Be concise.
- Keep the README simple.
- Start each source file with a comment on what it does, and comment what is not obvious. A new file also goes in the code map of `docs/project.md`.
- Always follow the planning document. Check it before and during the work, and raise any conflict with it before going on.
- Work phase by phase: stop at the end of each phase for the user's review, and write the entry in `docs/progress.md` first.
