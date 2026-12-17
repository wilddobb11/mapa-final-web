# Friends: optimization for large roles — design

Date: 2026-12-17. Builds on `docs/superpowers/specs/2026-12-15-friends-design.md` and changes its "Maximum 300 characters per role" constraint. The implementation plan is not written yet: write it under `docs/superpowers/plans/` and agree it with the user before any code.

## Intent

A friend of the user suggested removing the 300-character cap so the app handles 500 or 1000 characters. Today a dense 300-character role is already slow (0.3–0.45 s per edit, about 470 MB of undo; see `docs/progress.md`). The goal is to make large roles fast by changing how the code works, not by changing language.

This project comes first. The maps-and-timeline project (`2026-12-17-maps-timeline-design.md`) builds on it.

## Goals

- A dense role with 1000 characters works smoothly in the browser version and in the `.exe`.
- Remove the 300 cap, or raise it (see Open questions).
- Keep everything that works today: file format v1, autosave, undo, the 12 criteria, the tests.

## Non-goals

- No rewrite in C, Rust or WebAssembly. The bottlenecks are in how the code works (full copies, full rewrites, all-pairs loops), and they behave the same in any language. Discussed with the user on 2026-12-17. Revisit only if a measured hot spot remains after this work.
- No new features. Behavior visible to the user stays the same, except for speed and the cap.
- No change to the file format here. The maps-and-timeline project introduces version 2; changing the format once is simpler than twice. Change it here only if a measurement shows v1 save or load breaks the budget.

## Constraints

- `CLAUDE.md` rules: zero runtime dependencies, single `index.html` that works from `file://`, latest stable dev tools, no overengineering.
- Never lose the user's real lists (browser storage and `%LOCALAPPDATA%\friends`). Any storage migration keeps the old copy until the new one is confirmed written and readable.
- Tests use generated roles only and never touch real user data.

## Measured problems and changes

Measure each point first with a generated dense role (300, 500, 1000 characters; every pair has a value) and record the numbers before and after in `docs/progress.md`.

### 1. Undo history (`src/model/store.js`, `src/model/history.js`)

Today: every `commit` stores `structuredClone(role)`, up to 60 copies. At 1000 characters that is several GB.

Change: store what each edit changed and how to reverse it (for example cell, old value, new value; character added or removed with its relations). Undo applies the reverse. Memory then depends on the size of each edit, not on the size of the role. Keep 60 steps and the current rules (renaming is not undoable).

Design it so the maps-and-timeline project can record its edits (scene changes) the same way.

### 2. Autosave (`src/model/storage.js`, `src/main.js`)

Today: on every change, all roles are serialized to dense v1 JSON (two n×n arrays per role) and written to `localStorage`. At 1000 characters that is about 2 million cells per role on every edit, and a few large roles pass the `localStorage` quota (about 5 MB).

Change:

- Move autosave to IndexedDB (built into the browser and WebView2, no dependency). It has a much larger quota and stores objects directly.
- Write only the roles that changed, with the in-memory sparse form (`relations` keyed `from|to`), not dense v1.
- Write after a short pause (debounce), not on every keystroke, and never block the UI.
- Keep detection of writes from another tab (today `lastSeen`; in IndexedDB a revision number per save).
- Migration: on first start, read the existing `localStorage` data, write it to IndexedDB, read it back to check it, and only then use IndexedDB. Keep the `localStorage` copy; do not delete it.
- Keep the current behavior when storage is blocked or unreadable (backup copy, warning, `.json` as the safe copy).
- Check the `.exe`: WebView2 must keep IndexedDB in `%LOCALAPPDATA%\friends` like it keeps `localStorage` now.

### 3. Map layout (`src/layout/force.js`)

Today: repulsion compares every pair in each of 600 iterations. At 1000 nodes that is about 300 million pair operations, several seconds.

Change: compute repulsion with a Barnes–Hut quadtree (about n·log n per iteration). Attraction and the negative-weight extra repulsion stay per link. Keep k = 130, 600 iterations, cooling, gravity and the seed.

The result is close to the exact one but not identical, which differs from the source spec's force algorithm. Positions already saved do not change; only a new "Generar mapa" or "Reorganizar" gives slightly different results. See Open questions.

If generation still takes more than about 2 s at 1000 nodes, move it to a Web Worker built inline into the single HTML file, and check that it works from `file://` and in the `.exe`.

`buildLinks` reads every pair with string keys; read `role.relations` directly instead.

### 4. Matrix (`src/ui/matrix.js`)

Already virtualized: only visible cells are drawn. Measure scrolling and opening the cell editor at 1000 characters. Fix only what the measurement shows.

### 5. Map drawing (`src/ui/map.js`)

Canvas 2D. A dense 1000-character role can have about 500,000 links, drawn on every frame while panning or zooming. Measure; if a frame takes more than about 30 ms, draw links once to an offscreen canvas and reuse it while the view moves, redrawing at full quality when it stops. Fix only what the measurement shows.

### 6. The cap (`src/model/role.js`, `csv.js`, `fileFormat.js`, `src/ui/characters.js`)

`MAX_CHARACTERS` is used by add, CSV import, file loading, the counter "n / 300" and the tests. Change it as decided (see Open questions) in all of them.

## Performance budget (dense role, 1000 characters, typical PC)

| Action | Target |
| --- | --- |
| Edit a matrix cell (incl. autosave scheduling) | < 50 ms |
| Undo | < 50 ms |
| Undo memory, 60 steps | < 50 MB |
| "Generar mapa" | < 2 s, with the existing "generating…" indicator |
| Pan / zoom the map | ≥ 30 frames per second |
| Scroll the matrix | no visible stutter |
| Load / save a `.json` file | < 2 s |

Add a benchmark script (not part of `npm test`, for example `npm run bench`) that generates the roles and prints these numbers.

## Decisions

From the user (2026-12-17):

- Keep JavaScript; fix how the code works.
- Optimization first, then the maps-and-timeline project.

**my call** (to confirm with the user):

- Change history to "store the edit, not the role".
- IndexedDB for autosave, keeping the `localStorage` copy.
- Barnes–Hut for repulsion; Web Worker only if still needed.
- File format unchanged here.
- Phase order: 1 benchmark and budget, 2 undo, 3 autosave, 4 layout, 5 matrix and map drawing (only if measured), 6 cap and final check.

## Open questions

1. Remove the cap entirely, or raise it to a fixed number (for example 1000, the size that is tested)? A fixed cap keeps the app inside the tested range.
2. Barnes–Hut always, or only above 300 nodes so small maps keep exactly today's layout?

## Status

Draft from the conversation of 2026-12-17. Waiting for the user's answers to the open questions and approval.
