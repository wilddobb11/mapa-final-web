# No Character Cap and Stability for Large Roles Implementation Plan

**Closed plan.** The step boxes below were not ticked while working; the phase table and `docs/progress.md` are the record of what was done. Later work may have changed what this plan describes.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the 300-character cap and make large roles safe: the app never crashes, never freezes the window for more than about 1 s without a loading screen, and never loses data.

**Architecture:** Same split as today (pure logic in `src/model` and `src/layout`, thin DOM layer in `src/ui`). Undo stores per-edit entries recorded by the model primitives instead of role copies. Map generation runs in time slices behind a loading screen, with Barnes–Hut above 300 nodes. Autosave moves to IndexedDB and runs on a timer (every X minutes, 1 minute by default and minimum, adjustable up to 60 minutes in an Opciones dialog, only when something changed), migrating the old `localStorage` data without deleting it.

**Tech Stack:** Vite, Vitest (dev only), vanilla JavaScript, Canvas 2D, IndexedDB. New dev dependency: `fake-indexeddb` (tests only). No runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-17-optimization-design.md` (approved 2026-12-20). Also read `docs/progress.md` and `docs/superpowers/specs/2026-12-15-friends-design.md`.

## Phase status

Update this table when a phase is approved by the user. Status values: ☐ pending, ◐ in progress, ✔ approved by the user.

| Phase | Name | Status |
| --- | --- | --- |
| 1 | Remove the cap, generators, benchmark baseline | ✔ approved by the user |
| 2 | Undo by entries | ✔ approved by the user |
| 3 | Loading screen, sliced map generation, Barnes–Hut | ✔ approved by the user |
| 4 | Autosave in IndexedDB | ✔ approved by the user |
| 5 | Measure and fix the rest | ✔ approved by the user |
| 6 | Final check | ✔ approved by the user |

## Execution protocol

Same cycle as the first plan (`docs/superpowers/plans/2026-12-15-friends-implementation.md`), with no exceptions:

1. Mark the phase ◐. Run its tasks in order (implement, then review, then the next task).
2. Run the automated lines of the **Phase gate** and tick them only with real output in hand.
3. Append an entry to `docs/progress.md` using the template at the top of that file, with the before and after numbers.
4. **Stop.** Report to the user in Spanish: what was built, which gate lines passed, which manual lines the user must check. Do not start the next phase.
5. After the user approves, mark the phase ✔ and commit the docs (the approval of the gate is the approval to commit). **How commits work in practice (ruling 2026-12-20):** the work happens on the local branch `optimization`; each task is committed there by its implementer; `master` is only fast-forwarded to the branch after the user approves a phase gate; nothing is pushed unless the user asks.
6. Design changes the user asks for mid-plan (the timed autosave, the Opciones dialog, Task 9b) are written into the spec and this plan first, committed, and only then built.

If a task conflicts with the spec or this plan, stop and raise it before going on.

## Global Constraints

- Zero runtime dependencies; dev dependencies only, latest stable versions.
- The built output is one `dist/index.html` that works from `file://` and in the `.exe` (no external script or stylesheet references).
- No cap on the number of characters. Matrix values stay integers −10..10; file format `matriz-relaciones` version 1 is unchanged.
- Force layout constants unchanged: k = 130, 600 iterations with cooling, repulsion k²/d, attraction w·d²/k·1.2, negative-weight extra repulsion |w|·k²/d·2.5, gravity 0.08·position, fixed seed. Maps of up to 300 characters must come out exactly as today.
- Undo keeps 60 steps; renaming a role is not undoable; history is cleared when the active role changes.
- Never lose user data: the `localStorage` copy is never deleted; a migration is verified by reading back before it is trusted; tests and benchmarks use generated roles only.
- All user-visible text in Spanish; code, identifiers, comments, commit messages and docs in English.
- No features beyond the spec (the loading screen is the only addition). Keep the README simple.
- PC first (≥ 900 px); pointer events only.

## Review Focus

Inputs and failures the spec implies but does not spell out. Each has its pinning test in the owning task.

1. Undoing the removal of a character that had relations and a map position restores all of it (Task 3).
2. Cancelling map generation midway leaves positions and undo history untouched (Task 7).
3. Another tab saved newer data: this tab must not overwrite it (Task 10).
4. With the autosave disabled, or between two ticks, nothing is written; turning it back on writes the accumulated changes at the next tick (Tasks 11 and 11b).
5. Stored data that cannot be read is copied aside and never overwritten, and a failed migration keeps the `localStorage` copy usable (Tasks 10 and 11).

---

# Phase 1: Remove the cap, generators, benchmark baseline

**Goal:** Roles of any size can be created, and there is a repeatable way to generate the two test profiles and measure them.

### Task 1: Remove the cap

**Files:**
- Modify: `src/model/role.js` (delete `MAX_CHARACTERS` and the check in `addCharacter`), `src/model/csv.js` (the size check near line 104), `src/model/fileFormat.js` (check near line 60), `src/ui/characters.js` (counter near line 180)
- Test: `tests/role.test.js`, `tests/csv.test.js`, `tests/fileFormat.test.js`

**Interfaces:**
- Produces: `MAX_CHARACTERS` no longer exists; nothing may import it.

- [ ] **Step 1: Write the failing tests.** In `tests/role.test.js`: replace the cap test (line ~58) with `it('adds more than 300 characters')` adding 301 names and asserting `role.characters.length === 301`. In `tests/csv.test.js`: replace the `MAX_CHARACTERS - 1` test with `it('imports a file that brings the role past 300 characters')` asserting `added === 301` and no error. In `tests/fileFormat.test.js`: replace any "more than 300" rejection test with `it('loads a file with 301 characters')` (build with `serializeRole` of a 301-character role, then `parseRole`; characters equal 301).
- [ ] **Step 2: Run** `npm test` — expect those three FAIL.
- [ ] **Step 3: Implement.** Remove the constant, the three checks and their messages; remove the imports. In `characters.js` the counter text is `1 personaje` when there is one character, otherwise `${n} personajes`.
- [ ] **Step 4: Run** `npm test` and `npm run build` — expect all PASS and `grep -r "MAX_CHARACTERS" src tests` finds nothing.

### Task 2: Test-role generators and `npm run bench`

**Files:**
- Create: `bench/generate.js`, `bench/bench.js`, `tests/generate.test.js`
- Modify: `package.json` (script `"bench": "node bench/bench.js"`)

**Interfaces:**
- Produces: `createDenseRole(n: number): Role` (every ordered pair has a non-zero value from a seeded PRNG, some negative; about n·(n−1) relations); `createSparseRole(n: number, perCharacter: number, seed = 1): Role` (about `perCharacter` outgoing relations per character, to random other characters). Both return normal roles (`createRole`, ids and names `P0…`), with `positions` empty.

- [ ] **Step 1: Write the failing test** `tests/generate.test.js`: `createDenseRole(20)` has 20 characters and exactly 380 relations; `createSparseRole(200, 5)` has 200 characters and between 800 and 1000 relations (duplicates may reduce it); both are deterministic (same call twice gives the same relation keys); no relation key has equal ends.
- [ ] **Step 2: Run** `npx vitest run tests/generate.test.js` — expect FAIL (module missing).
- [ ] **Step 3: Implement the generators.** Write `role.relations` and `role.characters` directly instead of calling `setRelation` (it searches the character list on every call and would take hours at 1000 characters).
- [ ] **Step 4: Run** the test — expect PASS.
- [ ] **Step 5: Implement `bench/bench.js`.** For each profile (dense 1000, sparse 5000 × 20) print, one line each: generation time; `commit` of one `setRelation` (average of 20) and `undo`; heap used after 60 commits (`process.memoryUsage().heapUsed` delta, run with `--expose-gc` and `global.gc()` before reading when available); `buildLinks`; `computeLayout`; `serializeRole`; `JSON.stringify` size of that result. Each measurement runs in a `try/catch` and prints `FAILED: <message>` instead of stopping. Later phases add lines.
- [ ] **Step 6: Run the baseline** `npm run bench` and keep its output (a crash or `FAILED` here is the finding, not a problem). If Node runs out of memory, rerun that profile alone with `node --max-old-space-size=8192`.

### Task 2b: Browser timing harness (added 2026-12-20 at the user's request)

**Files:**
- Create: `bench/browser/run.js`, `bench/browser/README.md` (3-5 lines)
- Modify: `package.json` (script `"bench:browser": "node bench/browser/run.js"`, dev dependency `puppeteer-core`, latest stable)

**Interfaces:**
- Produces: `npm run bench:browser [-- --profile <name>] [-- --target dist|exe]` prints one table (profile, action, ms or `FAILED: <message>`) for the built page `dist/index.html` opened from `file://` in the installed Chrome (`C:/Program Files/Google/Chrome/Application/chrome.exe`, no browser download), headless, with a fresh temporary user-data directory deleted afterwards (the user's real browser data is never touched). The profiles are the generator profiles of Task 2, saved as v1 `.json` files in a temporary directory.
- Actions measured per profile, each with a 10-minute timeout and its own try/catch: load the `.json` through the real file input (`Cargar`); `Generar mapa` (time to finish, and the longest main-thread block measured by a `requestAnimationFrame` gap probe injected into the page); edit one matrix cell through the real editor; `Deshacer`; pan and zoom the map (average frame time over 30 frames); scroll the matrix; reload the page and time until the role is back (autosave restore); hide and show one character. Also records the page's JS heap (`performance.memory`) after load and after the edits.
- Must run against the current build (`npm run build` first; the script builds if `dist/index.html` is missing). Later phases rerun it for before/after numbers and extend it (loading screen, cancel, migration).

- [ ] **Step 1:** Implement the harness driving the real UI with real mouse and keyboard events. Run it once on dense 200 and sparse 1000 to prove it works; then the full set once and keep the table.
- [ ] **Step 2:** `npm test` and `npm run build` still pass; `bench/browser` is not part of `npm test` or the built page.

### Phase 1 gate

Automated: `npm test` passes; `npm run build` OK; `npm run bench` produced numbers (or `FAILED` lines) for both profiles. Log the baseline table in `docs/progress.md`.
Manual (user): add the 301st character in the app; the counter reads "301 personajes"; import a CSV that crosses 300.

---

# Phase 2: Undo by entries

**Goal:** Undo memory depends on the size of each edit, never on the size of the role.

### Task 3: Journal and recording primitives

**Files:**
- Create: `src/model/journal.js`, `tests/journal.test.js`
- Modify: `src/model/role.js`

**Interfaces:**
- Produces in `journal.js`: `createJournal(): { entries: Entry[] }`; `recordInto(journal, fn): void` (runs `fn` with the journal active, restores the previous active journal even if `fn` throws); `note(entry): void` (no-op when no journal is active); `revert(role, entries): void` (applies the inverse of each entry, newest first, in place).
- Entry shapes: `{k:'rel', key, prev: {v,t} | undefined}`; `{k:'add', id}`; `{k:'remove', index, character, relations: [key, {v,t}][], position: [x,y] | undefined}`; `{k:'update', id, prev: object}` (a `structuredClone` of the old values of the patched fields only); `{k:'pos', id, prev: [x,y] | undefined}`; `{k:'positions', prev: Record<id,[x,y]>}` (the old object itself).
- Produces in `role.js`: `setPositions(role, positions): void` (replaces `role.positions`, notes `positions`); `setPosition(role, id, xy): void` (notes `pos`). `writeRelation`, `addCharacter`, `updateCharacter`, `removeCharacter` now call `note` before changing anything.

- [ ] **Step 1: Write the failing tests** in `tests/journal.test.js`, each running a role through `recordInto` then `revert` and comparing with a `structuredClone` taken before:
  - `reverts a relation set, changed and cleared` (three cases, including a mutual `setRelation` which notes two entries).
  - `reverts an added character`, `reverts a character update (name, color, visible, properties)`.
  - **Review Focus 1:** `reverts the removal of a character with relations in both directions and a map position` — the character returns at the same index with every relation and its position.
  - `reverts setPositions and setPosition in a mixed sequence` (setPosition, then setPositions, then setPosition; the final state equals the start).
  - `note outside a journal does nothing` and `recordInto restores the previous journal when fn throws`.
  - `randomised: 200 seeded random operations, each its own journal; reverting them newest first reproduces every earlier snapshot` (operations: add, update, remove, setRelation mutual or not, setPosition, setPositions).
  - `an entry's size does not depend on the role`: one `setRelation` in a role with 2000 characters and 20000 relations produces exactly one entry.
- [ ] **Step 2: Run** `npx vitest run tests/journal.test.js` — expect FAIL.
- [ ] **Step 3: Implement** `journal.js` and the changes in `role.js`. `removeCharacter` finds the character's index and collects its relations while it already scans `role.relations`.
- [ ] **Step 4: Run** `npm test` — expect all PASS (existing role tests unchanged).

### Task 4: Store uses the journal; call sites; CSV preview

**Files:**
- Modify: `src/model/store.js`, `src/ui/map.js` (the two `commit` sites at lines ~254 and ~323), `src/ui/topbar.js` (CSV import), `src/model/csv.js`
- Test: `tests/store.test.js`, `tests/csv.test.js`

**Interfaces:**
- Consumes: `createJournal`, `recordInto`, `revert`, `setPositions`, `setPosition` (Task 3).
- Produces: `previewCsvImport(role, text): { added: number, skipped: {name, reason}[] }` in `csv.js` — the same summary `importCharactersFromCsv` would return, without changing the role. `createStore` keeps its public API; `commit`, `undo` behave as today.

- [ ] **Step 1: Write the failing tests.** In `tests/store.test.js`: `commit no longer clones the role` (spy on `globalThis.structuredClone`; expect it is not called during `commit` or `undo`); `commit rolls back with the journal when fn throws after partial edits` (the existing rollback test must still pass and the role keeps identity); `undo does not touch the role name` (rename, then undo an earlier edit: name stays). In `tests/csv.test.js`: `previewCsvImport returns the summary of importCharactersFromCsv and leaves the role untouched` (compare against a real import on a clone; also with duplicates and blank names).
- [ ] **Step 2: Run** the two files — expect the new tests FAIL.
- [ ] **Step 3: Implement.** `commit(fn)`: new journal, `recordInto(journal, () => fn(role))`; on a throw `revert(role, journal.entries)` and rethrow; otherwise `history.record(journal.entries)` (always, even if empty, as today). `undo()`: `revert(role, entries)`; remove `replaceContents` and the name workaround. In `map.js` use `setPositions(r, positions)` and `setPosition(r, node.id, [node.x, node.y])`. In `topbar.js` replace the `structuredClone(store.activeRole())` trial with `previewCsvImport` and only commit when `added > 0`.
- [ ] **Step 4: Grep every `store.commit(` callback** in `src/ui/*.js` (`characters.js`, `matrix.js`, `map.js`, `topbar.js`) and confirm each only mutates the role through the model primitives (`addCharacter`, `updateCharacter`, `removeCharacter`, `setRelation`, `setPositions`, `setPosition`, `importCharactersFromCsv`). Route any direct write through a primitive (add one to `role.js` with a journal entry and a test if needed) and list what you found in the progress entry.
- [ ] **Step 5: Run** `npm test` and `npm run build` — expect PASS.
- [ ] **Step 6: Extend `bench/bench.js`** with "heap after 60 commits" using the new store and `undo` timing; rerun `npm run bench` and compare with the baseline.

### Phase 2 gate

Automated: `npm test`, `npm run build`, `npm run bench` (undo heap for 60 steps no longer grows with the role; record the numbers).
Manual (user): undo and Ctrl+Z after editing a cell, moving a node, adding, hiding and deleting a character (with relations), generating the map, and importing a CSV; each step returns exactly to the previous state.

---

# Phase 3: Loading screen, sliced map generation, Barnes–Hut

**Goal:** Generating the map on a large role shows progress, can be cancelled, and never freezes the window; maps up to 300 characters stay identical.

### Task 5: Loading screen

**Files:**
- Create: `src/ui/loading.js`, `tests/loading.test.js`
- Modify: `src/styles.css` (overlay, colors from the existing theme variables), `src/main.js` (create it and pass it on)

**Interfaces:**
- Produces: `createOverlayTimer(delayMs, { show, hide }, timers = globalThis): { cancel(): void }` — calls `show` after `delayMs` unless `cancel()` came first; `cancel()` calls `hide` only if `show` ran. `createLoading(): { start(options?: { message?: string, cancellable?: boolean, delay?: number }): Task }` with default `delay` 300; `Task = { progress(fraction: number | null, message?: string): void, signal: AbortSignal, finish(): void }`; starting while another task is active throws `Error('Loading already active')`. `withLoading(loading, options, work: (task: Task) => Promise<T>): Promise<T>` — starts, yields one macrotask (so the page can paint), runs `work`, always finishes, and on a memory failure shows `describeFailure(error)` in an alert and rethrows. `describeFailure(error): string` — for `RangeError`, `QuotaExceededError` or a message containing `memory` returns `Se ha agotado la memoria. No se ha cambiado nada; usa «Guardar» para conservar tu trabajo.`, otherwise `No se ha podido completar la operación.`.
- Overlay DOM: one element `role="status"` `aria-live="polite"` appended to `document.body`, with the message, a `<progress>` (indeterminate when the fraction is `null`; shows "mensaje 40 %" otherwise), and a `Cancelar` button only when `cancellable` (calls the task's `AbortController`). While visible, every other child of `document.body` is set `inert` (so clicks and Ctrl+Z cannot reach the app) and restored on hide.

- [ ] **Step 1: Write the failing tests** with `vi.useFakeTimers()`: `shows nothing before the delay` (finish at 299 ms: `show` never called, `hide` never called); `shows after the delay and hides on cancel` (`show` at 300 ms, `hide` once on `cancel`); `cancel twice is harmless`; `describeFailure` maps `RangeError`, an error named `QuotaExceededError`, and a plain error to the three strings above.
- [ ] **Step 2: Run** `npx vitest run tests/loading.test.js` — expect FAIL.
- [ ] **Step 3: Implement** the pure parts first, then the DOM part (not unit-tested; checked in the gate). Wire `createLoading()` in `main.js` and pass it to `mountTopbar` and `mountMap` as the option `loading`.
- [ ] **Step 4: Run** `npx vitest run tests/loading.test.js` — expect PASS; `npm run build` OK.

### Task 6: `buildLinks` by relations

**Files:**
- Modify: `src/layout/force.js`
- Test: `tests/force.test.js`

**Interfaces:**
- `buildLinks(role): { nodes, links }` — same signature and the same output as today, including link order (sorted by the visible-character index of `a`, then of `b`), computed in one pass over `role.relations` instead of every pair.

- [ ] **Step 1: Capture golden numbers before changing `force.js`.** Print, with the current code, `computeLayout` for two fixtures: (a) 40 nodes in a ring plus 10 chords, seed 1; (b) exactly 300 nodes, the same pattern, seed 7. Paste into the test file, rounded to 6 decimals, the first 5 nodes' coordinates and the sum of all x and all y of each fixture.
- [ ] **Step 2: Write the tests.** `golden: layouts up to 300 nodes are unchanged` (the pasted numbers; must pass before and after every change in this phase); `buildLinks equals the old all-pairs implementation` — keep the old implementation inside the test file as `referenceBuildLinks` and compare on 30 seeded random roles (mixed one-way, mutual, negative, cancelling pairs, hidden characters).
- [ ] **Step 3: Run** — the golden test passes, the equality test passes trivially against itself; then implement: build a `Map` from visible id to index, walk `Object.keys(role.relations)`, split each key once, add `v` to a numeric pair key (`low * visibleCount + high`) when both ends are visible; links are the sorted pair keys with sum ≠ 0, `w = sum / 2`, normalized by the maximum |w| as today.
- [ ] **Step 4: Run** `npm test` — expect PASS.

### Task 7: Sliced layout

**Files:**
- Modify: `src/layout/force.js`
- Test: `tests/force.test.js`

**Interfaces:**
- Produces: `createLayout(nodes, links, options): { step(maxMs: number): boolean, progress(): number, result(): Record<id,[x,y]> }` — `step` runs whole iterations until `maxMs` of wall time has passed and returns `true` when all iterations are done; `progress()` is 0..1. `computeLayout(nodes, links, options)` keeps its signature and result (it runs `createLayout` to completion). `computeLayoutAsync(nodes, links, options, { onProgress, signal, sliceMs = 12 } = {}): Promise<Record<id,[x,y]>>` — loops `step(sliceMs)`, calls `onProgress(fraction)` after each slice, yields with `setTimeout(0)`, and rejects with `DOMException('Aborted', 'AbortError')` as soon as `signal` is aborted. `layoutIfUnplacedAsync(role, { signal, onProgress } = {}): Promise<void>` — as `layoutIfUnplaced`, assigning `role.positions` directly (no undo step), using `computeLayoutAsync`.

- [ ] **Step 1: Write the failing tests.** `computeLayoutAsync gives the same positions as computeLayout` (fixture (a) and a 400-node fixture, same seed); `reports increasing progress ending at 1`; **Review Focus 2:** `abort rejects with AbortError and leaves the input untouched` (abort after the first `onProgress`; the role used to build `nodes`/`links` is unchanged; no positions returned); `layoutIfUnplacedAsync does nothing when positions exist`.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Refactor** the iteration loop into `createLayout` without changing the arithmetic; the golden test from Task 6 must keep passing.
- [ ] **Step 4: Run** `npm test` — expect PASS.

### Task 8: Barnes–Hut above 300 nodes

**Files:**
- Modify: `src/layout/force.js`
- Test: `tests/force.test.js`

**Interfaces:**
- `computeLayout` / `createLayout` options gain `exactBelow = 300` and `theta = 0.8`. With `n <= exactBelow` the repulsion code is today's all-pairs loop, untouched. With `n > exactBelow` the repulsion comes from a quadtree rebuilt each iteration (center of mass and node count per cell; a cell is used as one body when `size / distance < theta`); attraction, negative-weight repulsion, gravity, cooling and the seed are unchanged.

- [ ] **Step 1: Write the failing tests.** `two cliques of 200 joined by one weak link: mean distance inside a clique is under half the mean distance between cliques` (the same test passes with `exactBelow: Infinity` as the reference); `350 nodes without links give finite coordinates`; `coincident initial positions stay finite above 300 nodes` (350 nodes, `iterations: 5`, with a hook-free approach: build nodes and links so several share a position by passing a tiny `k`, or call the exported tree builder directly if you export one for testing); `5000 nodes with 20 links each finish`: no time assertion, only that the result has 5000 finite pairs (use `iterations: 20` to keep the test short); the golden test still passes.
- [ ] **Step 2: Run** — expect the new tests FAIL.
- [ ] **Step 3: Implement** the quadtree with typed arrays (no per-node objects); cap the depth (about 40) and treat coincident points deterministically as the exact loop does.
- [ ] **Step 4: Run** `npm test` — expect PASS. Extend `bench/bench.js` with `computeLayout` at the dense 1000 profile (the attraction loop still visits about 500,000 links per iteration; a slow result is expected and accepted) and at sparse 5000; record both.

### Task 9: Use the loading screen in the app

**Files:**
- Modify: `src/ui/map.js`, `src/ui/topbar.js`, `src/ui/characters.js` only if it shows the old "Generando…" text, `src/styles.css` (remove the old `busy` indicator rules)
- Test: manual (gate)

**Interfaces:**
- Consumes: `withLoading`, `computeLayoutAsync`, `layoutIfUnplacedAsync` (Tasks 5, 7).
- `generate(reseed)` flow: `withLoading(loading, { message: 'Generando mapa…', cancellable: true }, async (task) => { buildLinks; positions = await computeLayoutAsync(nodes, links, { seed }, { onProgress: (f) => task.progress(f), signal: task.signal }); store.commit(r => setPositions(r, positions)) })`. An `AbortError` is swallowed: no commit, `needsFit` unchanged, no message. If the active role changed while it ran, nothing is committed.
- File load (`topbar.js`): wrap read, `parseRoleFile` and `layoutIfUnplacedAsync` in `withLoading` with `'Cargando archivo…'` (not cancellable, indeterminate). Save: `'Guardando archivo…'`. CSV import: `'Importando CSV…'`.

- [ ] **Step 1: Implement** the three flows above; remove the old `busy` element and its CSS; keep the hint text logic.
- [ ] **Step 2: Run** `npm test`, `npm run build` — expect PASS.
- [ ] **Step 3: Drive the built page** in headless Chrome with a generated 1000-character dense role loaded through the real file input, and a sparse 5000 one: generation shows the overlay with a moving percentage, Cancelar leaves the map and Deshacer exactly as before, finishing places the nodes, Ctrl+Z during the overlay does nothing, a small role never flashes the overlay.

### Task 9b: Fast file parsing and overlay before parsing (added 2026-12-20 after a diagnosis)

**Why:** the Task 9 browser run showed that loading a large file blocked the window for 49 s (dense 1000) and 117 s (sparse 2500), and sparse 5000 never loaded, with no overlay. The diagnosis found `parseRole` (`src/model/fileFormat.js`) called `setRelation` for every pair, and each call did two linear `findCharacter` lookups: O(n³). The overlay could not paint either, because the 300 ms timer cannot fire while the parse holds the thread.

**Files:** Modify `src/model/fileFormat.js`, `src/ui/topbar.js`; Test: `tests/fileFormat.test.js`.

**Done:** `parseRole` writes the stored relations directly (no per-pair lookup; same validation, same errors, same stored shape: a verbatim copy of the old path in the tests proves equal output on seeded random valid and corrupt files, and a guard test counts `Array.prototype.find` calls); `topbar.js` shows the overlay immediately (`delay: 0`) for files over 1 MB (`IMMEDIATE_OVERLAY_BYTES`) and keeps the 300 ms default for small files. Result: parse of dense 1000 5.7 s → 1.3 s, sparse 2500 122 s → 0.2 s, sparse 5000 never → 0.5 s.

**Left for later:** the `addCharacter` name check is O(n²) (about 1 s at 1000 characters): Phase 5 candidate. `saveAll` and `buildModel` costs: Phases 4 and 5.

### Task 9c: Fixed node size (added 2026-12-20 at the user's request)

**Why:** with a role of 500 fully connected characters the node radius (`16 + 3·√degree` world units in `src/ui/map.js`) reached about 83, far above the layout spacing (k = 130), so nodes overlapped and nothing could be told apart. The user decided that the size must not depend on the number of relations; only the lines show them.

**Files:** Modify `src/ui/map.js` (where `n.r` is computed, and anything that reads `degree` only for the radius); Test: `tests/` for the map model builder if one exists (`buildModel` is exported?), otherwise a small unit test of the radius rule extracted as a named constant.

**Interfaces:** every node has `r = NODE_RADIUS` (a named constant, **20** world units: my call, between today's smallest, 16, and the usual 22 of a character with 4 relations). Hit-testing, name placement, the PNG export bounds and the label layout keep reading `n.r`, so they follow. The layout (`force.js`) never reads `r`: positions are unchanged.

- [ ] **Step 1:** write the failing test: all nodes of a role with different numbers of relations have the same `r`.
- [ ] **Step 2:** replace the formula by the constant; remove `degree` if nothing else uses it.
- [ ] **Step 3:** `npm test`, `npm run build`; compare screenshots of the example role before and after (the look changes only in node size) and of dense-500 (nodes now distinguishable).

### Phase 3 gate

Automated: `npm test`, `npm run build`, `npm run bench`.
Manual (user): generate the map of the example role (no overlay flash, same map as before); load a large generated role and watch the progress, cancel once, let it finish once; the window never shows "no responde" in the browser or the `.exe` (`npm run build:exe`).

---

# Phase 4: Autosave in IndexedDB

**Goal:** Autosave scales with the edit, survives large roles, and the old data migrates safely.

### Task 10: IndexedDB storage module

**Files:**
- Create: `src/model/storage.js` (new content), `src/model/legacyStorage.js` (the current `storage.js`, moved with `git mv`, keeping `loadAll` renamed `readLegacy` and `backupUnreadable` renamed `backupLegacyUnreadable`; `saveAll` is deleted), `tests/storage.test.js` (new), `tests/legacyStorage.test.js` (the old tests, trimmed to the read functions)
- Modify: `package.json` (`npm install -D fake-indexeddb`)

**Interfaces:**
- Produces: `openStorage({ name = 'friends' } = {}): Promise<Storage | null>` — `null` when IndexedDB is missing or fails to open. `Storage` has:
  - `load(): Promise<{status:'empty'} | {status:'unreadable'} | {status:'ok', roles: Role[], activeId: string, dirtyIds: string[]}>`
  - `save({ roles, activeId, dirtyIds, changedIds }): Promise<'saved' | 'conflict' | 'failed'>` — one readwrite transaction over the stores `roles` (key `id`, value `{ id, name, characters, relations, positions }`, the in-memory form, not v1) and `meta` (key `'state'`, value `{ order: id[], active, dirty: id[], revision: number }`); writes only the roles in `changedIds`, deletes stored roles that are no longer in `roles`, and compares `meta.revision` with the one this tab last read or wrote, returning `'conflict'` without writing when they differ; on success increments the revision and remembers it.
  - `backupUnreadable(): Promise<'kept' | 'failed'>` — copies the raw stored records into a `backup` store under a new key (`Date.now()`), never overwriting an earlier backup.
  - `close(): void`.
- `isStoredRole(x): boolean` (exported, used by `load`): `id` and `name` strings, `characters` an array of objects with string `id`, `name`, `color`, boolean `visible`, array `properties`; `relations` and `positions` plain objects. Any record failing it makes `load` return `unreadable`.

- [ ] **Step 1: Write the failing tests** (`import 'fake-indexeddb/auto'`, a fresh database name per test): `load on a new database is empty`; `save then load round-trips roles, active role and dirty ids exactly (generated 50-character role with relations and positions)`; `save writes only changedIds` (spy on the transaction's `put` count via a wrapper, or read back a role modified in memory but not listed: the stored copy is the old one); `a removed role is deleted from the store`; **Review Focus 3:** `a second connection that saved first makes this save return 'conflict' and leaves the stored data as the other tab wrote it`; **Review Focus 5:** `a stored role with a broken shape makes load return unreadable, and backupUnreadable keeps a copy that a later save does not overwrite`; `openStorage returns null when indexedDB is undefined` (temporarily delete `globalThis.indexedDB`).
- [ ] **Step 2: Run** `npx vitest run tests/storage.test.js` — expect FAIL.
- [ ] **Step 3: Implement.** Wrap `IDBRequest`/`IDBTransaction` in small promise helpers; every failure (quota, blocked, aborted) becomes `'failed'`, never an unhandled rejection.
- [ ] **Step 4: Run** `npm test` — expect PASS (the old tests now live in `legacyStorage.test.js`).

### Task 11: Timed autosave, migration, asynchronous startup

**Files:**
- Create: `src/model/autosave.js`, `tests/autosave.test.js`, `src/model/migrate.js`, `tests/migrate.test.js`
- Modify: `src/model/store.js` (revision counters), `src/main.js`, `tests/store.test.js`

**Interfaces:**
- Produces in `store.js`: `store.revisionOf(id: string): number` — starts at 0 for a role, increases on every commit, undo, rename and when the role is added.
- Produces in `autosave.js`: `createAutosave(store, storage, { getIntervalMs, onProblem, timers = globalThis }): { reschedule(): void, stop(): void }` — **timed, not per change** (decision of the user, 2026-12-20). A tick fires every `getIntervalMs()` milliseconds (read again before scheduling each next tick); at a tick it calls `storage.save` with `changedIds` = roles whose `revisionOf` differs from what was last written (all roles on the first save) **only if at least one role changed**, otherwise it writes nothing. The store notifications do not trigger writes. `getIntervalMs()` returning 0 means the autosave is disabled: no tick is scheduled and nothing is written (revisions keep counting, so turning it on later writes everything that changed since the last write); there is **no write when the page closes or is hidden** (decision of the user); `reschedule()` restarts the countdown with the current interval (called when the user changes the setting); `onProblem('failed' | 'conflict')` is called once per kind; after `'conflict'` it stops writing; a save already running is waited for before the next starts.
- Produces in `migrate.js`: `migrateLegacy(storage, legacy): Promise<'migrated' | 'failed'>` — saves every legacy role with `changedIds` = all, then calls `storage.load()` and checks that each role's `serializeRole` JSON equals the legacy one; never touches `localStorage`.
- `main.js` startup, in this order: `openStorage()`; if it returned a storage, `load()`; if `empty`, `readLegacy()` and, when it returns data, `migrateLegacy` (when it returns `null` but the old key exists, `backupLegacyUnreadable()` copies it aside as today before anything is written); if `unreadable`, `backupUnreadable()` (a `'failed'` result turns autosave off, as today); if there is no stored data at all and nothing was backed up, create the example role as today. The whole startup runs under `withLoading(..., 'Cargando tus listas…')`. When `openStorage()` returns `null`, legacy data (if any) is still loaded read-only, autosave is off, and the existing "El autoguardado no está disponible…" message is shown once. Messages for `failed` and `conflict` stay as they are in `main.js` today. The one-time migration writes to IndexedDB even when the autosave is disabled. No `pagehide` or `visibilitychange` handler is registered.

- [ ] **Step 1: Write the failing tests** with `vi.useFakeTimers()` and `fake-indexeddb`: `a tick with no changes writes nothing`; `several commits inside one interval produce one save, at the tick`; `only roles whose revision changed are written`; `the interval is read again after each tick`; `reschedule restarts the countdown with the new interval`; **Review Focus 4:** `with getIntervalMs returning 0 nothing is written however many changes happen, and after reschedule() with a real interval the accumulated changes are written at the next tick`; `a conflict is reported once and later changes are not written`; `a failed save is reported once`; in `tests/store.test.js`: `revisionOf increases on commit, undo and rename and starts at 0`; in `tests/migrate.test.js`: `migrates a legacy payload and reads back equal roles`; **Review Focus 5:** `when the read-back differs (simulated by a storage whose load drops a role) it returns 'failed'` and the legacy data in `localStorage` is still there (fake `localStorage` object injected or `vi.stubGlobal`).
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement** the three pieces and rewrite the startup and the autosave block in `main.js`.
- [ ] **Step 4: Run** `npm test`, `npm run build` — expect PASS.
- [ ] **Step 5: Drive the built page in headless Chrome and Edge:** first run (example role), edit, wait for the tick (1 minute by default), reload (restored), two tabs (conflict message), a profile that has only the old `localStorage` payload (seed it by hand in the page before loading the new build) migrates and still shows all roles, blocked IndexedDB (override `indexedDB` before the app loads) shows the message and keeps the data in memory.

### Task 11b: Autosave interval setting and the Opciones dialog (added 2026-12-20 at the user's request)

**Files:**
- Create: `src/model/settings.js`, `tests/settings.test.js`, `src/ui/options.js`
- Modify: `src/ui/topbar.js` (an `Opciones` button before the theme button), `src/main.js` (create the autosave with `getIntervalMs: () => getAutosaveMinutes() * 60000` and call `autosave.reschedule()` when the setting changes), `src/styles.css`

**Interfaces:**
- Produces in `settings.js`: `AUTOSAVE_CHOICES = [0, 1, 2, 5, 10, 15, 30, 60]` (minutes; `0` means disabled), `DEFAULT_AUTOSAVE_MINUTES = 1`; `getAutosaveMinutes(storage = globalThis.localStorage): number` — reads key `friends:settings` (JSON `{ autosaveMinutes }`); anything missing, unparsable, not in `AUTOSAVE_CHOICES` or unreadable (blocked storage) gives 1; `setAutosaveMinutes(minutes: number, storage = globalThis.localStorage): boolean` — false (nothing written) when `minutes` is not in `AUTOSAVE_CHOICES` or the write fails, true otherwise; it keeps other keys of the stored settings object.
- Produces in `options.js`: `mountOptions(button: HTMLButtonElement, { onAutosaveChange(minutes: number): void }): void` — clicking `button` opens a `<dialog>` (same styling and keyboard behavior as the tutorial dialog: Escape closes, focus returns to the button) titled `Opciones` with a labeled `<select>` `Autoguardar cada` whose options read `Desactivado`, `1 minuto`, `2 minutos`, `5 minutos`, `10 minutos`, `15 minutos`, `30 minutos`, `1 hora`, preselected with the stored value, the note `Solo se guarda si hay cambios y no se guarda al cerrar la página. Usa «Guardar» para tener un archivo.`, and a `Cerrar` button. Choosing a value calls `setAutosaveMinutes` and, when it returns true, `onAutosaveChange(minutes)`; when it returns false the select goes back to the stored value.

- [ ] **Step 1: Write the failing tests** in `tests/settings.test.js` with a small in-memory fake storage: `defaults to 1 minute when nothing is stored`; `returns a stored valid choice, including 0 (disabled)`; `falls back to 1 for 3, 61, -1, a string, null or broken JSON`; `setAutosaveMinutes rejects values outside the list and writes nothing`; `setAutosaveMinutes keeps other settings keys`; `returns 1 and false when storage throws`.
- [ ] **Step 2: Run** `npx vitest run tests/settings.test.js` — expect FAIL.
- [ ] **Step 3: Implement** `settings.js`, then `options.js`, the topbar button (Spanish label `Opciones`) and the wiring in `main.js`. The dialog works in light and dark mode (existing CSS variables).
- [ ] **Step 4: Run** `npm test`, `npm run build` — expect PASS. Drive the built page in headless Chrome: open Opciones, change to 5 minutes, reload, the select shows 5 minutes; with the default 1 minute and a fake clock (or `BENCH`-style page script that advances timers) confirm an edit is written at the tick and not before; with no edit nothing is written.

### Task 12: Size check (the `.exe` was taken out by the user on 2026-12-20: it is built and checked once, in Phase 6)

**Files:**
- Modify: `bench/bench.js` only if useful; otherwise a throwaway page under the scratchpad

- [ ] **Step 1: In a headless browser** (not Node) generate the dense 1000 and sparse 5000 roles with the same generators, call `storage.save` with all roles changed, and record the time the main thread is blocked (a `requestAnimationFrame` gap probe) and the stored size (`navigator.storage.estimate()`).
- [ ] **Step 2: If the main thread is blocked more than 1 s, stop and report to the user** with the numbers and these options: a compact stored form (ids once, relations as typed arrays) or splitting a role into records. Do not implement either without asking. If it is under 1 s, record that and go on.
- [ ] **Step 3 (SKIPPED by the user, moved to Phase 6 Task 15):** Check the `.exe`. `npm run build:exe`, run `release/Mapa de relaciones.exe`, add a character, close, reopen: the data is back and `%LOCALAPPDATA%\friends` contains the IndexedDB files. Close any copy of the exe you started when you finish.

### Phase 4 gate

Automated: `npm test`, `npm run build`. Manual (user): reload keeps everything; open the app with the data you had before this change (browser version only: the `.exe` is built at the very end, Phase 6): all your lists are there; make an edit, wait more than a minute, reload: the edit is there; make an edit and close the tab right away: the browser warns about unsaved changes, and the edit is NOT in the autosave (by design); open Opciones, choose another interval or Desactivado, reload: the choice is kept; with Desactivado, edit, wait several minutes, reload: the edit is gone; two tabs show the stale-tab message.

---

# Phase 5: Measure and fix the rest

**Goal:** Find what still freezes or crashes at the test range and fix only that.

### Task 13: Measurements

**First, repair the browser harness (found stale at the Phase 4 gate):** `bench/browser/run.js` still reads `localStorage['friends:roles']` in its reload step and never waits for an autosave tick (it always fails with "autosave stored nothing"), and it looks for the file input right after `load`, before the asynchronous startup has created it. Make it wait for the input, shorten the timers (as the scratchpad scripts `task12/t12.mjs` and `task13/run13.mjs` do) or wait for a real tick, and check restore through the app instead of `localStorage`. Do this as the first step of Phase 5, with a test run on one small profile.

- [ ] **Step 1: Measure, in headless Chrome driving the built page with the two generated roles,** and write one table in `docs/progress.md` (action, dense 1000, sparse 5000, verdict "ok" or "fix"): scrolling the matrix and opening the cell editor; panning and zooming the map (frame time); opening the character list; `removeCharacter` of a character with many relations; `buildLinks` (it runs before the overlay can paint, so a block over 1 s is a "fix"); `Guardar` and `Cargar` of the `.json` v1 (time, file size, any failure); hide and show a character; CSV import of 1000 rows. Verdict is "fix" when a single action blocks the window for more than 1 s or fails.
- [ ] **Step 2: Save-file limit.** If `Guardar` or `Cargar` of the v1 file fails or exceeds 5 s at 5000 characters, do not change the format: report it to the user as the known limit that version 2 (maps-and-timeline project) solves.

### Task 14: Fix what the table marks "fix"

Only the rows marked "fix" are done; each fix follows the same pattern: a failing test or a reproducible measurement first, then the smallest change, then the measurement again, recorded in the table. Pre-decided fixes:

- **Character list** (`src/ui/characters.js`): render only the visible rows using `visibleRange` from `src/map/viewport.js` (fixed row height); keyboard navigation and the selected row must keep working.
- **Map drawing** (`src/ui/map.js`): while panning or zooming draw the links once into an offscreen canvas and reuse it, redrawing at full quality when the view stops moving.
- **`buildLinks` over 1 s**: make it a slice-friendly generator consumed by `withLoading` between slices.
- **`removeCharacter`**: keep a per-role index only if the scan itself is over 1 s; otherwise leave it.
- **Memory failures**: make sure each heavy operation in `topbar.js` and `map.js` already goes through `withLoading` (so `describeFailure` applies); add the missing ones. Task 9's review noted that save, CSV import and file load alert twice on a memory failure (`withLoading` shows the message and the caller's catch shows another); `generate` already avoids it with `isMemoryFailure`.
- **Update (user, after testing the Phase 4 build, 2026-12-20):** loading the dense and the sparse sample files, zooming, clicking characters and panning the map no longer show the freezes. Hiding a character was re-tested afterwards and is also fine (the user judged the problem solved; reaction time is short even with 2500 characters). **The map-drawing asks below are therefore considered resolved by the user and are NOT to be built unless the Phase 5 measurements still mark a row "fix".** Before building any drawing fix, re-measure zoom, pan, click and hide/show in a real (non-headless) Chrome window on dense 500/1000 and sparse 2500/5000; only the rows that are still slow get the fix below.
- **Asked by the user after testing a 500-character fully connected role (2026-12-20), do these first in this phase:** zoom in/out freezes for about 2 s and hiding a character freezes for about 2 s in the user's window (headless measurements were 14 ms and 420 ms, so measure in a real, non-headless Chrome window with a temporary profile first). Fixes: (1) while zooming or panning, draw the map once into an offscreen canvas and show that image moved/scaled, redrawing sharp about 150 ms after the view stops; (2) a cheaper rebuild when hiding or showing a character (no full `buildModel`, and autosave serialization is already off this path after Phase 4); (3) only if still needed, simplified link drawing (no dashes, fewer strokes) above a link-count threshold, which must not change maps of 300 characters or fewer.
- **Found by the Phase 3 measurements (expected "fix" rows):** `map.js` `buildModel` (about 1.5 s at dense 1000, it also runs on every notify) and the map redraw of about 477,000 links at dense 1000 (every edit, Deshacer and show costs 2-26 s, and pan or zoom is about 25 s per frame); sparse 5000 blocks the window 31 s in Generar mapa and each edit costs about 30 s (same causes); `addCharacter`'s O(n²) name check (about 1 s of the dense 1000 load).

### Phase 5 gate

Automated: `npm test`, `npm run build`, the measurement table complete with "ok" on every row. Manual (user): scroll and edit in a large generated role; nothing freezes.

---

# Phase 6: Final check

### Task 15: Final verification and docs

- [x] **Step 1: Walk the spec's six success criteria** with both profiles in Chrome, Edge and the `.exe`, ticking each with output in hand; record in `docs/progress.md`.
- [x] **Step 2: Docs.** Update `README.md` and `src/ui/tutorial.js` only if they mention the 300 limit; add one line to `docs/superpowers/specs/2026-12-15-friends-design.md` under "Added after delivery" saying the cap was removed (link to the optimization design); update `CLAUDE.md` Handover with `npm run bench`; set the phase table above to ✔.
- [x] **Step 3: Final whole-branch review** by a fresh reviewer against the spec, with focus on the undo, migration and timed autosave paths; fix what it finds.

### Phase 6 gate

Automated: `npm test`, `npm run build`, `npm run build:exe`, `npm run bench`. Manual (user): open your real lists in the browser version and in the `.exe`, edit, close, reopen.

---

## Ideas for later (asked by the user, not scheduled, not part of this plan)

- **Locate the selected character on the map** (2026-12-20): with thousands of characters it is hard to find which node is the selected one after "Generar mapa" repositions everything. Something like highlighting or centering the selected character. Agree its design with the user before building it (it may fit the maps-and-timeline project).
