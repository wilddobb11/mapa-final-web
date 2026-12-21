# Friends: no character cap and stability for large roles — design

Date: 2026-12-20 (first draft 2026-12-17). Builds on `docs/superpowers/specs/2026-12-15-friends-design.md` and removes its "Maximum 300 characters per role" constraint. The implementation plan is not written yet: write it under `docs/superpowers/plans/` and agree it with the user before any code.

This project comes first. The maps-and-timeline project (`2026-12-17-maps-timeline-design.md`) builds on it.

## Intent

A friend of the user suggested removing the 300-character cap. The user's wish (2026-12-20): **remove the cap so a role can be of any size.** They do not mind that generating the map takes longer, as long as the wait is not excessive and the app never crashes or freezes. Speed is not the goal; **never crashing, never freezing and never losing data** is.

Today a large role can bring the app down in three ways: undo keeps 60 full copies of the role (memory), "Generar mapa" blocks the window for seconds (the browser or the `.exe` then shows "not responding"), and autosave rewrites every role on every change into `localStorage` (about 5 MB quota). The work is to remove those risks by changing how the code works, not by changing language.

## Goals

- No cap on characters. The counter shows "n personajes".
- Within the tested range (below) the app does not crash, the window never freezes for more than about 1 s without a loading screen, and no data is lost.
- A **loading screen** for any operation that can take noticeable time.
- Keep everything that works today: file format v1, undo, autosave, the 12 criteria, the existing tests.

## Non-goals and anti-goals

- No rewrite in C, Rust or WebAssembly. The bottlenecks are in how the code works, and they behave the same in any language (discussed with the user, 2026-12-17).
- No speed targets or strict benchmark budgets. Slower is accepted; freezing and crashing are not.
- No new features beyond the loading screen and the Opciones dialog for the autosave interval. Visible behavior stays the same, except the cap, long waits that now show progress, autosave happening on a timer instead of after every change, and the map nodes having one fixed size (see below).
- No change to the file format here (version 2 belongs to the maps-and-timeline project).
- Anti-goal: silently losing data, or leaving the window frozen with no sign of life.
- "No limit" is literal only up to the computer's memory. If memory runs out, the app must show a message and keep the data, not close.

## Constraints

- `CLAUDE.md` rules: zero runtime dependencies, single `index.html` that works from `file://` and in the `.exe`, latest stable dev tools, no overengineering, Spanish UI, English code and docs.
- Never lose the user's real lists (browser storage and `%LOCALAPPDATA%\friends`). Any storage migration keeps the old copy until the new one is written and read back.
- Tests and benchmarks use generated roles only and never touch real data.

## Test range

Two generated profiles, used to measure and to check:

- **Dense:** 1000 characters, every pair has a value (about 1 million relations). Worst case.
- **Sparse large:** 5000 characters, about 20 relations each. A very large role.

The user's real use is not known to be this large; the range exists to prove there is no crash well beyond it.

## Approaches considered

- **A. Remove the cap and harden only what can break** (chosen by the user, 2026-12-20): change undo, map generation and autosave; measure the rest and fix only what fails.
- **B. The original full proposal** with strict speed budgets and a strict benchmark. More work than needed for the goal.
- **C. Only remove the number 300.** Fastest, but a 1000-character role would exhaust memory through undo and the app would close.

## Changes

### 1. Remove the cap (`role.js`, `csv.js`, `fileFormat.js`, `characters.js`, tests)

Delete `MAX_CHARACTERS` and its messages; CSV import and file loading no longer refuse by size; the counter reads "n personajes". Update the tests that used the constant. Do this first, since the generators for the test range need it.

### 2. Undo stores the edit, not the role (`store.js`, `history.js`, `role.js`, `map.js`)

Today `commit(fn)` clones the whole role before every edit, and `fn` is an arbitrary function, so the store cannot know what it changed. Data changes in only three ways: relations, the character list, and positions. The change:

- The model primitives record what they change and how to reverse it in an undo entry: `writeRelation` (key, previous value or absence), add / remove / update character (a removal keeps the character, its index, its relations and its position), and position writes (previous value).
- `commit(fn)` collects the entries produced while `fn` runs and stores them as one undo step. If `fn` throws, it applies the entries in reverse (this replaces today's snapshot rollback).
- Writes made directly by the UI (`r.positions = positions` and `r.positions[id] = ...` in `ui/map.js`) go through new primitives (`setPositions`, `setPosition`), so everything is recorded.
- Keep 60 steps and today's rules: renaming a role is not undoable; history is cleared when the active role changes.
- Memory then depends on the size of each edit, not of the role. The maps-and-timeline project records its edits the same way.

What each edit stores (examples):

- Cell Ana→Beto from 3 to 7: "cell Ana→Beto, was 3". A few bytes, whatever the size of the role. A mutual edit stores both cells.
- Moving a node: "node X, previous position (x, y)".
- Adding a character: its id only; undo removes it.
- CSV import: the ids of the added characters only.
- Deleting a character: the character, its relations and its position, so it can be restored. Proportional to that character, not to the role.
- Generating or reorganizing the map: the previous positions of all nodes. Proportional to the number of characters, not to the number of relations (5000 characters: about 5000 coordinate pairs).

### 3. Map generation that never freezes the window (`force.js`, `map.js`, `ui/loading.js`)

- The layout runs in **slices**: a few iterations at a time (about 12 ms of work per turn), then yields to the browser so the window stays alive. No Web Worker: a worker built into a single `index.html` is riskier from `file://` and in the `.exe`. Use a worker only if slices prove not enough.
- The pure synchronous `computeLayout` stays, as the reference and for the tests; the sliced version must give the same result for the same input (a test checks it).
- Shows the loading screen with progress ("Generando mapa… 40 %") and a **Cancelar** button. Cancelling leaves the previous positions untouched and creates no undo step.
- **Barnes–Hut** quadtree for the repulsion **only above 300 nodes**, so maps of up to 300 characters come out exactly as today. The result above 300 is close to, not identical to, the exact one (a difference from the source spec's algorithm, accepted by this decision). Attraction and the negative-weight repulsion stay per link; k = 130, 600 iterations, cooling, gravity and seed are unchanged.
- `buildLinks` iterates `role.relations` once (cost proportional to the number of relations) instead of visiting every pair with string keys (cost n²).
- A dense 1000-character role still has about 500,000 links and may take many seconds to lay out. That is accepted, because the window stays alive and shows progress.

### 4. Autosave in IndexedDB (`storage.js`, `main.js`)

- Move autosave from `localStorage` to IndexedDB (built into the browser and WebView2, no dependency; much larger quota).
- Store each role as one record in its in-memory form (`relations` keyed `from|to`, not dense v1), plus one record with the active role, the unsaved ids and a revision number. Write only the roles that changed.
- **Autosave runs on a timer, not on every change** (decision of the user, 2026-12-20: saving the user's own data is mostly the user's job through "Guardar"). Every `interval` minutes the app checks whether any role changed since the last write and, only if one did, writes the changed roles; with no changes nothing is written. The interval is 1 minute by default and never less than 1 minute. A new **Opciones** dialog (button in the top bar) lets the user raise it up to 60 minutes with a list of fixed choices: 1, 2, 5, 10, 15, 30 and 60 minutes, plus **Desactivado**, which turns the autosave off completely: nothing is written until the user turns it back on, and the changes made meanwhile are written at the first tick after it is turned on. The one-time migration of old data at startup still runs. The choice is kept in `localStorage` (key `friends:settings`, like the theme) and applies from the next tick.
- **Nothing is written when the page closes or is hidden** (decision of the user, 2026-12-20): the existing warning when closing with changes not saved to a file is enough, and it is up to the user whether the timed autosave plus remembering to use "Guardar" is sufficient. Changes made since the last tick are lost if the page closes or crashes before the next tick; the `.json` file is the safe copy.
- Another tab writing is detected by the revision number (replaces `lastSeen`); the current messages stay.
- Startup becomes asynchronous: read IndexedDB before deciding between the example role and the stored data (today `main.js` decides synchronously). The loading screen covers the read.
- **Migration:** on first start with no IndexedDB data, read the `localStorage` data, write it to IndexedDB, read it back and check it, then use IndexedDB. The `localStorage` copy is kept, never deleted.
- Keep today's behavior when storage is blocked, unreadable or full: backup copy where possible, a warning, and `.json` as the safe copy.
- Check that the `.exe` keeps IndexedDB in `%LOCALAPPDATA%\friends` like it keeps `localStorage` now.
- A role is written whole. If a 5000-character write is too slow or too large when measured, write it in pieces (for example one record per character row) or shorten the relation keys; decide from the measurement, not before.

### 5. Loading screen (`src/ui/loading.js`)

One small component used by every long operation:

- Appears only if the operation lasts more than about 300 ms, so short operations do not flash it.
- Covers the app and blocks input while visible; text in Spanish with `role="status"` so screen readers announce it; follows light and dark mode.
- A progress bar when the progress is known (map generation, file loading, CSV import), otherwise an indeterminate one.
- A **Cancelar** button only where cancelling is safe (map generation).
- Used for: reading autosave at startup and the migration, generating the map, loading a `.json`, saving a `.json`, importing a CSV.

### 6. Measure the rest, fix only what fails

Measure at the test range and fix only what freezes or crashes; do not optimize what is merely slow:

- Matrix scrolling and the cell editor (already virtualized).
- Map drawing with many links (if a frame is too slow, draw the links once to an offscreen canvas and reuse it while the view moves).
- The character list with 5000 rows (rendered whole today; virtualize only if it freezes).
- `removeCharacter` (scans all relations).
- Saving and loading `.json` v1 at the test range. v1 stores two n×n arrays, so a 5000-character file is very large (tens of millions of cells). If this breaks, report it to the user and do not change the format here: the sparse format of version 2 belongs to the maps-and-timeline project.
- Out-of-memory: wrap the heavy operations so a failure becomes a Spanish message and the data stays.

## Success criteria

For both test profiles, in the browser version and in the `.exe`:

1. Add, edit and delete characters, edit cells, undo, hide and show, import a CSV: no crash and no freeze longer than about 1 s without the loading screen.
2. "Generar mapa" shows the loading screen with progress, can be cancelled without side effects, and finishes.
3. 60 undo steps do not make memory grow with the size of the role (measured and recorded).
4. After an autosave tick and a reload, the role is restored exactly; with no changes, or with the autosave disabled, nothing is written; data from `localStorage` migrates without loss.
5. Maps of up to 300 characters are identical to today's.
6. All existing tests pass; new tests cover the undo entries, sliced layout equal to the synchronous one, Barnes–Hut quality, the storage migration and the loading screen's timing rule.

## Suggested phases

Follow the existing execution protocol (stop after each phase for the user's review, write the entry in `docs/progress.md` first). Record before and after numbers in `docs/progress.md`.

1. Remove the cap; generators for the two test profiles; `npm run bench` (not part of `npm test`); baseline numbers.
2. Undo by entries.
3. Loading screen; map generation in slices, Cancelar, Barnes–Hut above 300, `buildLinks` by relations.
4. Autosave in IndexedDB, asynchronous startup, migration, `.exe` check.
5. Measure and fix the rest (section 6).
6. Final check on both profiles, README and tutorial text if they mention 300.

## Decisions

From the user (2026-12-17 and 2026-12-20): keep JavaScript and fix how the code works; this project before maps-and-timeline; remove the cap entirely; slower map generation is acceptable; approach A; a loading screen where needed; autosave by time instead of on every change (every X minutes, 1 minute minimum, adjustable in options up to 60 minutes, only when there are changes to save); no write when the page closes (the unsaved-changes warning is enough); an option to disable the autosave; **(2026-12-20, after testing a 500-character fully connected role) the size of a map node no longer grows with its number of relations: every node has the same fixed radius and the relations are shown only by the lines** (before: `16 + 3·√degree`, which made a role with hundreds of relations per character unreadable). This changes the look of existing maps too, on purpose.

**my call** (the user approved the design as a whole; these are details to check while reading):

- Undo entries recorded by the model primitives.
- Slices instead of a Web Worker; Barnes–Hut only above 300 nodes.
- IndexedDB with the timed autosave described above; the choice list (Desactivado, 1, 2, 5, 10, 15, 30, 60 minutes), the `friends:settings` key and the Opciones dialog; keep the `localStorage` copy.
- Loading screen threshold of about 300 ms and the list of operations that use it.
- Test profiles (1000 dense, 5000 sparse) and the criterion "no freeze longer than about 1 s".
- File format unchanged here, even if v1 files get very large at 5000 characters.

## Left to the builder

Exact shape of the undo entries and of the IndexedDB records; the slice size and Barnes–Hut accuracy parameter; the look of the loading screen; benchmark script structure; whether a given measurement needs a fix.

## Status

Written 2026-12-20 from the conversation and approved by the user. The autosave section was revised on 2026-12-20 at the user's request (timed autosave, Opciones dialog, option to disable, no write on close). All six phases built and approved by the user; the plan was closed on 2026-12-21 (the node size became fixed on 2026-12-20 at the user's request; the new `.exe` was built on 2026-12-21 and is checked by the user's own use). Progress and numbers: `docs/progress.md`; tasks: `docs/superpowers/plans/2026-12-20-optimization-implementation.md`.
