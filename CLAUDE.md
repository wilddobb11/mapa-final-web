# CLAUDE.md

## Project requirements

Local relationship-map app ("friends"): per-role adjacency matrix of characters shown as a force-directed node map. PC first (single `index.html`, opens by double click, also packaged as a Windows `.exe`), phone later. Vite + plain JavaScript, zero runtime dependencies in the web app. UI text in Spanish; code and docs in English.

Read in this order: `docs/progress.md` (current state), then the design and plan of the work in progress (see Handover). Background: `docs/superpowers/specs/2026-12-15-friends-design.md` and `Mapa de relaciones especificación del proyecto.md` (source spec; later designs override it).

`docs/README.md` indexes the documents. Keep `docs/pending-checks.md` (what the user has not tried), `docs/testing.md` (tests carried out) and `docs/conversations.md` (summary of each session) up to date.

## Handover

The first plan (phases 0-8) and the optimization plan (`docs/superpowers/plans/2026-12-20-optimization-implementation.md`, concluded 2026-12-21) are complete, and so is the search, locate and accessibility plan (`docs/superpowers/plans/2026-12-21-search-locate-implementation.md`; open accessibility gaps in `docs/accessibility-audit.md`).

The timeline and statuses plan (design `docs/superpowers/specs/2026-12-22-timeline-design.md`, plan `docs/superpowers/plans/2026-12-22-timeline-implementation.md`) is complete too (approved 2026-12-22). The physical maps plan (design `docs/superpowers/specs/2026-12-22-maps-design.md`, plan `docs/superpowers/plans/2026-12-22-maps-implementation.md`, branch `maps`) is built: phases 1-5 approved, phases 6 and 7 waiting for the user's review. Delivery 3 is split: fog of war and player view (design approved 2026-12-23, `docs/superpowers/specs/2026-12-23-fog-design.md`, plan `docs/superpowers/plans/2026-12-23-fog-implementation.md`, branch `fog`, on top of `maps`; complete, approved 2026-12-23) goes first; drawing tools come next (design `docs/superpowers/specs/2026-12-23-drawing-design.md`, plan `docs/superpowers/plans/2026-12-23-drawing-implementation.md`, branch `draw`; design and plan approved; all 5 phases built, the last waiting for review). Do not change approved behavior without the user's authorization. Any other expansion starts as new work: agree it with the user, then give it its own design and plan under `docs/superpowers/`.

- Commands: `npm test`, `npm run build` (browser version), `npm run build:exe` (needs .NET 10 SDK, output in `release/`), `npm run bench` (Node timings and memory of the model and layout on generated large roles, run one profile at a time, see `bench/bench.js`), `npm run bench:browser` (the same in headless Chrome on the built page, temporary profile, see `bench/browser/README.md`).
- Backup: private GitHub repository `wilddobb11/friends`, branch `master`; work in progress may be on its own branch there too (now `maps` and `fog`; `fog` has a draft pull request to `master`, not to be merged without the user's say). Push only when the user asks.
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
- Always follow the planning document. Check it before and during the work, and raise any conflict with it before going on.
- Work phase by phase: stop at the end of each phase for the user's review, and write the entry in `docs/progress.md` first.
