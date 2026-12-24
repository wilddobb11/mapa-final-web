# Progress log

What has been built, phase by phase, and how. Read this first to know the current state of the project. First plan: `docs/superpowers/plans/2026-12-15-friends-implementation.md`; later plans are beside it.

**Current state (2026-12-24):** Everything planned so far is complete, approved, checked by hand by the user and on `master` (pushed to GitHub): the first plan (Phases 0-8), optimization, search, locate and accessibility, timeline and statuses (delivery 1 of 3), physical maps (delivery 2), and delivery 3 (fog of war with the player view, drawing tools). Audited on 2026-12-23; the four faults found are fixed (`docs/testing.md`) and the `.exe` was rebuilt afterwards. Touch, a second screen and accessibility with real tools are not checked and are to be left aside (user, 2026-12-24). Missions are complete, tried by the user and on `master` (PR #2). The note of a mission is also kept on closing (merged 2026-12-24). No work is in progress. Where the work differs from its plans (documented in the entries), it stays as approved (user, 2026-12-24). The `.exe` was last rebuilt on 2026-12-24 and includes all of it. Phone layout: postponed (user, 2026-12-24). Open minor points: the two "Pending" sections about looks and minor faults below, `docs/accessibility-audit.md`, and the notes left in some older entries (for example, search Phase 4 and optimization "Known limits").

## Entry template

Append one entry per phase, newest at the bottom. Keep it factual and short.

```markdown
## Phase N: <name> — <date> — <approved by user: yes/no>

**Built:** files created or changed (one line each, with purpose).
**How:** key implementation decisions and anything that differs from the plan.
**Public interfaces:** exact signatures other code relies on (only if new or changed).
**Checks:** commands run and their result; manual checks and who confirmed them.
**Criteria covered:** list of the 12 criteria now met (numbers).
**Pending / notes:** known gaps, follow-ups, deviations to review.
```

## Entries

## Phase 0: Scaffold — 2026-12-15 — approved by user: yes

**Built:** `package.json` (scripts dev/build/test, dev dependencies only), `vite.config.js` (vite-plugin-singlefile), `index.html` (Spanish title and h1 "Mapa de relaciones"), `src/main.js`, `src/styles.css`, `README.md`, `.gitignore` (node_modules, dist, .superpowers), `tests/smoke.test.js`.
**How:** Vite 8.4.4, vite-plugin-singlefile 2.3.4, Vitest 5.1.2 (all latest at install time, dev only; zero runtime dependencies). The build inlines script and CSS into one `dist/index.html` (1.07 kB).
**Public interfaces:** none yet.
**Checks:** `npm test` → 1 passed. `npm run build` → OK, `dist/index.html` has 0 matches for `<script src=` / `<link rel="stylesheet"`. Task review (subagent): spec compliant, approved, no Critical/Important issues. Manual double-click check on file:// confirmed by the user when approving the phase.
**Criteria covered:** none yet (scaffold only).
**Pending / notes:** committed after user approval (first commit of the repo).

## Phase 1: Data model and JSON files — 2026-12-15 — approved by user: yes

**Built:** `src/model/role.js` (role, character and relation operations), `src/model/fileFormat.js` (JSON <-> role), `tests/role.test.js` (14 tests), `tests/fileFormat.test.js` (35 tests).
**How:** roles are mutated in place (the store will snapshot with `structuredClone` in Phase 4). Relations are a dictionary `"idA|idB" -> {v, t}`; positions are keyed by character id. `parseRole` validates everything first and builds a new role with new ids, so a bad file never leaves partial data. Every validation error is Spanish (`RoleError`, `FileFormatError`). Duplicate names are rejected case-insensitively after trimming.
**Public interfaces:**
- `role.js`: `MAX_CHARACTERS=300`, `MIN_VALUE=-10`, `MAX_VALUE=10`, `RoleError`, `createRole(name)`, `addCharacter(role, {name, color?, properties?})`, `updateCharacter(role, id, patch)`, `removeCharacter(role, id)`, `setRelation(role, fromId, toId, {value, type}, mutual=false)`, `getRelation(role, fromId, toId)` -> `{v, t}`.
- `fileFormat.js`: `FileFormatError`, `serializeRole(role)` -> object (`formato`, `version`, `nombre`, `personajes`, `matriz`, `tipos`, `posiciones`), `parseRole(data)` -> Role.
**Checks:** `npm test` -> 3 files, 50 tests passed. TDD RED/GREEN seen by each implementer. Task reviews (subagent): both approved, no Critical or Important. Review Focus 2 (malformed files) and 4 (delete cleans relations) are covered by passing tests.
**Criteria covered:** logic of 9 and 10 (save/load format). The buttons come in Phase 6.
**Pending / notes (Minor, parked):** `updateCharacter` strips `id` from patches but no test asserts it; patch fields like `color` are not validated; relation `type` is not validated as a string; a save drops all positions if any character lacks one (they are recalculated on load); diagonal values in files are ignored; role `nombre` empty is accepted.

## Phase 2: CSV import — 2026-12-15 — approved by user: yes

**Built:** `src/model/csv.js` (CSV parsing and import), `tests/csv.test.js` (15 tests).
**How:** the import parses first, plans the additions after de-duplication, and only then adds, so a fatal error (no `nombre` header, empty file, more than 300 characters) leaves the role untouched. The separator (`;` or `,`) is detected from the header line ignoring quoted text; BOM, CRLF and lone CR are handled; quoted fields keep separators, doubled quotes and line breaks. `color` is used only when it is a valid hex, otherwise the default color is assigned. Other columns become properties and empty cells are skipped. Existing names, names repeated in the file and blank names are reported in `skipped` with Spanish reasons. `role.js` was not modified; characters are added through `addCharacter`.
**Public interfaces:** `CsvError`, `parseCsv(text): string[][]`, `importCharactersFromCsv(role, text): { added: number, skipped: {name, reason}[] }`.
**Checks:** `npm test` -> 4 files, 65 tests passed. TDD RED/GREEN seen. Task review (subagent): approved, no Critical or Important; adversarial inputs (unterminated quote, only separators, ragged rows, 5 MB cell, lone CR) did not crash. Review Focus 1 (Excel CSV) is covered by passing tests.
**Criteria covered:** none of the 12 directly (CSV is an extra of the design). The Importar CSV button comes in Phase 6.
**Pending / notes (Minor, parked):** 3-digit hex colors like `#abc` are stored as given (also in `fileFormat.js`); `<input type=color>` needs `#rrggbb`, so normalize colors at the model layer in Phase 4 before binding the color editor (shared `normalizeColor`, update tests). `parseCsv(undefined)` throws a raw TypeError (the UI always passes a string). An unterminated quote swallows the rest of the file into one cell without a warning. No test for overflow that dedup brings back under 300.

## Phase 3: Map layout — 2026-12-15 — approved by user: yes

**Built:** `src/layout/force.js` (link building and force layout), `tests/force.test.js` (11 tests).
**How:** Fruchterman–Reingold variant with the spec's constants (k=130, 600 iterations, repulsion k²/d, attraction w·d²/k·1.2, extra repulsion for negative weights |w|·k²/d·2.5, gravity 0.08, step cap from 1.5k to almost 0). Initial positions on a circle with jitter from a seeded PRNG (mulberry32), so the same seed gives the same map. Coincident nodes are separated deterministically; output coordinates are always finite. `role.js` was not modified.
**Public interfaces:** `buildLinks(role): { nodes: {id}[], links: {a, b, w}[] }` (visible characters only; `w = (vAB+vBA)/2` normalized by max |w|; zero-weight pairs omitted) and `computeLayout(nodes, links, { seed = 1, iterations = 600, k = 130 } = {}): Record<id, [x, y]>`.
**Checks:** `npm test` -> 5 files, 76 tests passed. 300 nodes / 1,000 links lay out in about 355 ms. Task review (subagent): approved, no Critical or Important. Measured margins over 7 seeds: triangle clustering ratio 0.214–0.215 (threshold 0.5); negative pair about 800–1,050 units farther than an unrelated pair, always the farthest pair of the graph. Review Focus 3 (0 or 1 visible, all-zero weights) is covered by passing tests.
**Criteria covered:** logic of 5 and 7 (proximity from weights, visible clustering). Drawing comes in Phase 5.
**Pending / notes (Minor):** with the literal spec constants the layout spreads over about 1,000–2,000 units, so the map camera (`fitView`, Phase 5) must fit that scale. The negative-link test compares against one unrelated pair only (stronger: compare with the max). The 0.001 step floor means the last steps are not exactly 0 (matches "almost 0").

## Phase 4: Roles, characters and matrix UI — 2026-12-15 — approved by user: yes (2026-12-16)

**Built:**
- `src/model/history.js`, `src/model/store.js` (+ tests): undo stack (60) and the store of roles.
- `src/model/role.js`, `csv.js`, `fileFormat.js`: new `normalizeColor` (fixes the Phase 2 note: `#abc` -> `#aabbcc`), used by character add/update, CSV import and file parsing.
- `src/ui/topbar.js`: role selector, Nueva, Renombrar, Borrar, Deshacer, Ctrl+Z.
- `src/ui/characters.js`: character list with visibility checkbox, add, editor (name, color, properties), delete, "N / 300" counter, Spanish error line.
- `src/ui/matrix.js` + `src/map/viewport.js` (`visibleRange`) + `tests/viewport.test.js`: virtualized matrix with the cell editor.
- `index.html`, `src/main.js`, `src/styles.css`: PC-first shell (top bar, left panel with tabs Personajes / Matriz, right area reserved for the map).
**How:** all role edits go through `store.commit`, so undo covers them; `commit` snapshots with `structuredClone` and rolls back if the edit throws. The character panel updates rows and editor in place (so keyboard focus and the first click on another row are not lost) and resets a field from the model when a commit fails. The matrix renders only the visible cells on both axes (128 DOM cells with 300 characters, not 90,000) and builds its editor once per pair. Role creation, rename and deletion are not undoable; undo history is cleared when the active role changes. User text is never inserted with `innerHTML`.
**Public interfaces:** `createHistory(limit=60)`, `createStore(initial?)` -> `{ getState, activeRole, addRole, renameRole, deleteRole, setActive, commit, undo, canUndo, subscribe }`, `normalizeColor(color)`, `visibleRange(scroll, viewport, cell, total, overscan=3)`, `mountTopbar(el, store)`, `mountCharacters(el, store)`, `mountMatrix(el, store)`.
**Checks:** `npm test` -> 8 files, 101 tests passed. `npm run build` OK, `dist/index.html` has no external script/stylesheet references. Task reviews (subagent): Tasks 5, 6 and 7 approved (Task 6 after two fix rounds). Subagents drove the built page in headless Chrome with real key and mouse events and confirmed: Tab order and focus, one-click row selection after an edit, duplicate/empty names revert with a Spanish error, mutual and one-way relations in the matrix, hidden characters dimmed, `<b>x</b>` shown as text, delete with relations, Ctrl+Z, invalid values rejected, matrix visible when opening its tab after adding characters. The user then checked it by hand (see below).
**Criteria covered (verified by the user):** 1, 2, 3, 4, 8 (matrix dimming; the map filter comes in Phase 5).
**Fix after the user's manual check (criterion 8):** the user reported that unchecking a character changed nothing in the matrix. Root cause: the toggle did reach the matrix (the `dim` class was applied and undo removed it), but `opacity: 0.35` on white cells with light-grey dashes was imperceptible, and it made the sticky headers translucent. Fix: hidden characters now get an opaque grey header with an italic struck-through name, and their cells a grey base with a dark hatch (also over colored value cells); titles and `aria-label` say "(oculto en el mapa)". Changed `src/styles.css` and `src/ui/matrix.js`. `npm test` 101 passed, build OK; before/after screenshots viewed. Awaiting the user's re-check.
**Second report on criterion 8 (same day):** the user said characters still did not show in the matrix. Not reproducible: with the Chrome DevTools protocol, real mouse/keyboard events, Chrome, Edge and Opera GX (the user's browser, opening `dist/index.html` directly) at widths 600–1920 px, characters appear and the hidden one is hatched. Working hypothesis (not confirmed by the user): there is no autosave until Phase 6, so reloading the page to pick up a new build empties the role, and the Matriz tab then showed a blank grid with no message. Added the empty state (message in Spanish "Aún no hay personajes. Añádelos en la pestaña «Personajes» para ver la matriz.", grid hidden) in `src/ui/matrix.js` and `src/styles.css`; verified by running (fresh load, add, hide, undo, delete all, new role, reload). `npm test` 101 passed. Note: reloading still empties everything until Phase 6.
**Layout change requested by the user (same day):** on screens >= 900 px the layout is now fixed to the window height: top bar and map stay in place, the left panel does not grow the page, the character list scrolls inside itself (own scrollbar) with counter and add row fixed above and the character editor pinned below (max 45% of the tab, scrolls internally); below 900 px the stacked layout still scrolls normally. CSS only (`src/styles.css`). Verified by running in Chrome (1366x768, 1280x600, 800 wide) and in Opera GX (screenshot viewed).
**Temporary test data (removed):** `src/tmp-seed.js` (role "Prueba 40", 40 characters, ~60 relations) was used for the user's manual check of the scrolling layout and has been deleted together with its two lines in `src/main.js`.
**Manual tests performed by the user (all passed, 2026-12-16):** criteria 1-4 (roles, characters, add/edit/delete, colors); criterion 8 matrix part (hidden characters shown grey/hatched in the matrix; the map part is verified in Phase 5); plain-text rendering of `<b>x</b>`; undo (button and Ctrl+Z); many characters scrolling in the matrix; fixed-height layout with the character list scrolling inside its own panel, editor pinned below, map area fixed, with 40 characters.
**Final checks at close:** `npm test` 8 files / 101 tests passed; `npm run build` OK after removing the temporary seed.
**Pending / notes (Minor, deferred):** the matrix editor can sit off-screen on small screens; Guardar closes the editor (unspecified); h1 is outside `#topbar`; Ctrl+Z is skipped also in checkbox/color inputs; `e.key.toLowerCase()` without optional chaining; role rename is not undoable but undo snapshots include `role.name`; text typed is lost after a failed commit; Enter during IME composition; `forceSync` reset not in a `finally`; store test gaps (undo of relations/positions at store level, 61 commits, unsubscribe during notify).

## Phase 5: Map — 2026-12-16 — approved by user: yes

**Built:**
- `src/map/viewport.js`: `zoomAt`, `panBy`, `fitView` (scale 0.02..8), with tests.
- `src/ui/map.js`: canvas map with Generar mapa, Reorganizar, +, −, Ajustar; wheel zoom, pan, node drag, selection with edge labels.
- `src/ui/exportPng.js` + `tests/exportPng.test.js`: `sanitizeFileName`, `exportPng`; "Exportar PNG" button in the top bar.

**How:** the map draws the characters that have a saved position. "Generar mapa" lays out the visible ones and removes the positions of the others (one undo step), so hiding, showing or adding a character changes the map only at the next generate; deletion is immediate. One line per pair: width from the average of both directions, red dashed if negative, thin gray if the average is 0. Dragging a node saves its position (one undo step).
**Public interfaces:** `mountMap(el, store)` -> `{ generate(reseed?), exportCanvas() }`, `sanitizeFileName(name)`, `exportPng(canvas, suggestedName)`, `mountTopbar(el, store, { onExport })` (replaces the Phase 4 signature).
**Plan deviation:** minimum scale lowered from 0.1 to 0.02: 300 characters spread about 15,000 units and did not fit.
**Checks:** `npm test` -> 9 files, 115 tests passed; `npm run build` OK. Task reviews (subagent) approved (Task 9 after one fix round: a click or drag was lost right after editing a text field). Subagents drove the built page in headless Chrome with real mouse events (generate, select, drag, zoom, pan, buttons, hide + generate, undo, 0/1/300 characters, PNG export with the name `a:b?` -> `ab.png`, cancel, empty map). The user then checked it by hand (see below).
**Criteria covered (verified by the user):** 5, 6, 7, 8 (map), 11, 12.
**Manual tests by the user (passed):** the Phase 5 gate list, plus a temporary role with 100 characters and random relations (removed afterwards). The 300-character limit was only checked by subagents in a headless browser.
**Pending / notes (Minor, deferred):** at the 300-character fit the nodes are about 1 px dots (zoom in to read); very large maps export below 2x (capped at 8000 px per side and about 40 MP); `mapa.png.` still doubles the extension; `fitView` in a container no larger than twice the margin drops to the minimum scale; a device pixel ratio change and real touch input are unverified.

## Phase 6: Files and autosave — 2026-12-16 — approved by user: yes

**Built:**
- `src/model/storage.js` + `tests/storage.test.js`: autosave of all roles to `localStorage`.
- `src/ui/topbar.js`: Guardar (downloads `<name>.json`), Cargar (adds a new role), Importar CSV, "Sin guardar en archivo" indicator; `beforeunload` warning while any role has unsaved changes.

**How:** the autosave stores each role in the file format (so it is validated on load) plus which roles are unsaved. Stored data that cannot be read is copied to a second key before it is overwritten. A tab whose view of the autosave is stale (another tab wrote it) does not overwrite it and says so. CSV files are decoded as UTF-8 with a Windows-1252 fallback (Excel in Spanish). `posiciones` now holds `null` for characters without a position (before, one missing position dropped them all). A file without positions gets a generated map with no undo step.
**Checks:** `npm test` -> 157 tests passed; `npm run build` OK. Task review approved, one fix round (unsaved indicator required by the design doc; unsaved state kept across reloads; second tab overwriting the autosave; undo step after loading). Subagents checked in headless Chrome and Edge: save/load round trip, bad and foreign JSON, Windows-1252 CSV, autosave restore, beforeunload, two tabs, blocked and full storage. The user then checked it by hand (see below).
**Criteria covered (verified by the user):** 9, 10.
**Manual tests by the user (passed):** the Phase 6 gate list (Guardar, Cargar, wrong file, CSV import, reload, close warning).
**Pending / notes (Minor, deferred):** a cancelled download still counts as saved (not detectable from the page); switching role in a second tab makes the first one stale; after the stale-tab alert nothing on screen shows that autosave is off; large files without positions freeze briefly on load (no "Generando…"); autosave serializes all roles on every change (about 90 ms per 300-character role); browsers only show the close warning after the page has been used.

## Phase 7: Tutorial, example and delivery — 2026-12-16 — approved by user: yes

**Built:**
- `src/ui/example.js` + `tests/example.test.js`: the "Ejemplo" role (8 invented characters, two clusters, negative and one-way relations), with its map laid out.
- `src/ui/tutorial.js`: 7-step tutorial dialog; "Tutorial" button in the top bar.
- README updated; the 12 "Cumplido" boxes ticked in the source spec.

**How:** the example is created only when the autosave has nothing stored, and is not marked unsaved. The tutorial opens once (flag in `localStorage`), so people who already have data also see it once. The character order of the example sets a wide layout so names show in small windows.
**Final review:** whole-project review found no Critical or Important issues. Fixed afterwards: undo keeps the list name; "Reorganizar" no longer changes the seed of other lists; an open matrix cell editor refreshes after undo or rename instead of rewriting old values.
**Checks:** `npm test` -> 163 tests passed; `npm run build` OK. Subagents checked in headless Chrome. The user then checked the Phase 7 list by hand and approved.
**Pending / notes (Minor, deferred):** with a dense 300-character role, 60 undo snapshots can take about 1 GB of memory and each edit about 0.2 s; several 300-character roles can fill the `localStorage` quota (the .json file is the safe copy); blocked storage gave an empty "Rol 1" instead of the example (fixed in the bug sweep); "Reorganizar" may hide names in short windows.

## Post-delivery: bug sweep — 2026-12-16 — approved by user: yes

**Built:** fixes in `src/model/csv.js`, `fileFormat.js`, `src/ui/{characters,matrix,map,topbar,exportPng,tutorial}.js`, `src/main.js`, `src/styles.css`, `index.html`; 7 new tests.
**How:** fixed: keyboard access to the character editor and matrix cells, Ctrl+Z on checkboxes, layout jump on the first edit, touch taps moving nodes, CSV quotes swallowing rows, Windows-1252 JSON, blank list name, `mapa.png.`, matrix editor below the fold, IME Enter, long names, blocked storage without the example.
**Checks:** `npm test` -> 170 passed; `npm run build` OK; headless Chrome and Edge (mouse, keyboard, touch, file inputs).
**Manual tests by the user (passed):** keyboard opening of a character and a matrix cell (Tab, Enter); Ctrl+Z on the visibility checkbox; no header jump on the first change; cell editor buttons in view; CSV with an unterminated quote rejected; `mapa.png.` saved as `mapa.png`. Touch, blocked storage and Windows-1252 were checked only by automated and browser tests.
**Pending / notes:** no pinch zoom; map nodes not reachable by keyboard; no on-screen sign that a stale tab stopped autosaving; dense 300-character roles stay slow (0.3-0.45 s per edit, about 470 MB of undo); physical touch, real IME and second monitor untested. The full table is a local working file (`.superpowers/`, not in the repository).

## Post-delivery: dark mode — 2026-12-16 — approved by user: yes

**Built:** `src/ui/theme.js` + `tests/theme.test.js`; color variables in `src/styles.css`; pre-paint script in `index.html`; "Modo oscuro" / "Modo claro" button.
**How:** follows the system until the button is pressed; the choice is kept in `localStorage`. PNG export always uses the light palette. To reach 4.5:1, matrix value shades and some light grays changed slightly, and light node outlines are a bit darker.
**Checks:** `npm test` -> 185 passed; `npm run build` OK; headless Chrome and Edge with emulated `prefers-color-scheme`. The user then confirmed by hand that dark mode works.

## Phase 8: Windows executable — 2026-12-16 — approved by user: yes

**Built:** `desktop/` (C# WinForms + WebView2 host), script `npm run build:exe` -> `release/Mapa de relaciones.exe` (about 47 MB, self-contained, git-ignored).
**How:** the exe embeds `dist/index.html` and serves it from a fixed origin, so autosave does not depend on where the exe is; data in `%LOCALAPPDATA%\friends`, separate from the browser version. One instance at a time; closing with unsaved changes asks first. The web app is unchanged.
**Checks:** `npm test` -> 185 passed; subagents drove the real exe (persistence, close warning, dialogs, CSV import, load, downloads, second instance, crashes). Review approved, one fix round. The user then checked it by hand and approved.
**Pending / notes:** unsigned (SmartScreen may warn on another PC); app icon `desktop/app.ico` (added at the user's request); the file dialog follows Windows language; closing while a page dialog is open asks "not responding" after 5 s; a matrix value not confirmed with "Guardar" is discarded on close.

## Optimization, Phase 1: Remove the cap, generators, benchmark baseline — 2026-12-20 — approved by user: yes

**Built:** `src/model/role.js`, `csv.js`, `fileFormat.js`, `src/ui/characters.js` (the 300 cap and its messages removed; counter reads "n personajes"); `bench/generate.js` (`createDenseRole`, `createSparseRole`), `bench/bench.js` (`npm run bench`, Node-level, one child process per profile), `bench/browser/run.js` (`npm run bench:browser`, real built page in headless Chrome with `puppeteer-core`, temporary profile), tests for the generators.
**How:** generators write `role.characters` and `role.relations` directly (`setRelation` searches the character list on every call and would take hours at 1000 characters). Profiles: dense 200/500/1000 (every pair has a value) and sparse 1000/2500/5000 with 20 relations per character. The browser harness drives the real UI (file input, matrix editor, map mouse events) and measures the longest main-thread block with a frame-gap probe.
**Checks:** `npm test` -> 13 files, 189 tests passed; `npm run build` OK, `dist/index.html` has no external script or stylesheet. Task reviews (subagent) approved after one fix round each (commit measurement edits spread across the role with create/clear/change mix; pan and zoom split, idle wait, 3-minute step wait).

**Baseline before the optimization (Node, `npm run bench`):**

| Profile | commit (avg 20) | heap after 60 commits | buildLinks | computeLayout (600 it) | serializeRole | v1 JSON |
| --- | --- | --- | --- | --- | --- | --- |
| dense 200 | 40 ms | 220 MB | 14 ms | 0.5 s | 16 ms | 0.2 MB |
| dense 500 | 353 ms | 1.5 GB | 90 ms | 3.3 s | 147 ms | 1.3 MB |
| dense 1000 | 1.7 s | 6.1 GB | 0.5 s | 14.2 s | 0.6 s | 5.2 MB |
| sparse 1000 x 20 | 22 ms | 122 MB | 0.6 s | 3.0 s | 0.5 s | 4.8 MB |
| sparse 2500 x 20 | 57 ms | 373 MB | 4.6 s | 17.0 s | 4.0 s | 30 MB |
| sparse 5000 x 20 | 129 ms | 747 MB | 20.8 s | 66.4 s | 34.5 s | 120 MB |

Undo itself costs about 0 ms (it swaps in a stored copy); its cost is the memory and the clone made on every commit.

**Baseline before the optimization (real page in Chrome, `npm run bench:browser`):**

| Profile | Cargar | Generar mapa (longest block) | edit cell | Deshacer | pan frame | reload and restore |
| --- | --- | --- | --- | --- | --- | --- |
| dense 200 | 1.1 s | 0.6 s (0.6 s) | 99 ms | 385 ms | 4 ms | 0.6 s |
| dense 500 | 8.6 s | 4.1 s (4.1 s) | 745 ms | 440 ms | 15 ms | 7.5 s |
| dense 1000 | 48 s | 24.5 s (24.5 s) | 4.0 s | 25.5 s | FAILED: about 25 s per frame, 10 min not enough for 30 | FAILED: autosave stored nothing (quota), alert shown |
| sparse 1000 x 20 | 10.5 s | 4.3 s (4.2 s) | 711 ms | 1.1 s | 3 ms | 6.7 s |
| sparse 2500 x 20 | 120 s | 26.1 s (26.1 s) | 7.3 s | 7.3 s | 7 ms | FAILED: autosave stored nothing (quota), alert shown |
| sparse 5000 x 20 | FAILED: not loaded after 10 minutes | not reached | | | | |

**Findings (the baseline confirms the spec):** dense 1000 and sparse 2500 cannot autosave (the 5 MB `localStorage` quota); every edit at 1000+ dense blocks the window for seconds; Generar mapa blocks the window for 24 s with no sign of life; a 5000-character role does not even load in 10 minutes (buildLinks and the v1 file are the first bottlenecks). Matrix scrolling stays fast at every size (virtualized).
**Pending / notes (Minor, deferred):** the bench's small-profile timings are noisy (e.g. 63 vs 385 ms for the same Deshacer); the browser harness does not cancel a timed-out action (it can contaminate the next one); `--target exe` is not implemented in the browser harness. Full minor list in the local ledger (`.superpowers/`).

## Optimization, Phase 2: Undo by entries — 2026-12-20 — approved by user: yes

**Built:** `src/model/journal.js` (`createJournal`, `recordInto`, `note`, `revert`); `src/model/role.js` (the primitives record journal entries; new `setPositions` and `setPosition`); `src/model/store.js` (`commit`/`undo` use the journal, no `structuredClone`); `src/model/csv.js` (`previewCsvImport`); `src/ui/map.js` and `src/ui/topbar.js` (call sites).
**How:** an edit no longer clones the whole role. Each primitive records small entries (what it changed and the old value) and undo reverts them in reverse order. Map generation, autosave and the file format are unchanged.
**Public interfaces:** `journal.js`: `createJournal()`, `recordInto(journal, entry)`, `note(...)`, `revert(role, entries)`; `role.js`: `setPositions(role, positions)`, `setPosition(role, id, pos)`; `csv.js`: `previewCsvImport`.
**Checks:** `npm test` -> 14 files, 204 tests passed. `npm run build` OK, `dist/index.html` 51.54 kB (gzip 18.97 kB), 0 matches for `<script src=` / `<link rel="stylesheet"`. `npm run bench` (Node, one profile at a time) and `npm run bench:browser` (dense 200, 500, 1000 and sparse 1000 x 20; sparse 2500 and 5000 skipped, their load takes minutes and this phase does not change it).

**Node, before (Phase 1) -> after:**

| Profile | commit (avg of 20) | heap delta after 60 commits | undo |
| --- | --- | --- | --- |
| dense 200 | 40 ms -> 0.0 ms | 220 MB -> -0.0 MB | ~0 -> 0.0 ms |
| dense 500 | 353 ms -> 0.1 ms | 1.5 GB -> -0.1 MB | ~0 -> 0.0 ms |
| dense 1000 | 1.7 s -> 0.1 ms | 6.1 GB -> -0.3 MB | ~0 -> 0.0 ms |
| sparse 1000 x 20 | 22 ms -> 0.0 ms | 122 MB -> -0.3 MB | ~0 -> 0.0 ms |
| sparse 2500 x 20 | 57 ms -> 0.1 ms | 373 MB -> -0.9 MB | ~0 -> 0.0 ms |
| sparse 5000 x 20 | 129 ms -> 0.2 ms | 747 MB -> -1.8 MB | ~0 -> 0.0 ms |

**Browser, before (Phase 1) -> after:**

| Profile | edit one matrix cell | Deshacer | hide + show one character (after) | heap after edits (after) |
| --- | --- | --- | --- | --- |
| dense 200 | 99 -> 52 ms | 385 -> 51 ms (JS; 368 ms to the painted frame) | hide 50 ms, show 45 ms (JS) | 14.3 MB |
| dense 500 | 745 -> 415 ms | 440 -> 419 ms (JS) | hide 417 ms, show 419 ms (JS) | 54.7 MB |
| dense 1000 | 4.0 s -> 2.2 s | 25.5 s -> 25.7 s (same) | hide 4.4 s, show 25.7 s | 313.4 MB |
| sparse 1000 x 20 | 711 -> 718 ms (same) | 1.1 s -> 1.1 s (same) | hide 910 ms, show 1123 ms | 80.0 MB |

Phase 1 did not record "hide + show" or the browser heap after edits, so those two columns have no "before". The Node `commit`, heap and `undo` rows come from the journal change, as intended.

**Rows that did NOT change, and why:** Node `generate`, `buildLinks`, `computeLayout`, `serializeRole` and the browser Cargar, Generar mapa, pan, zoom and reload-and-restore rows are the same as the baseline within noise. Map generation, load, map drawing and autosave belong to later phases. At dense 1000 every browser edit, Deshacer and show still costs 2-25 s because each edit redraws the map's 477,000 links (map drawing is Phase 5) and re-serializes everything for autosave (Phase 4). dense 1000 still fails pan (about 25 s per frame), zoom and autosave (5 MB quota, alert shown), as in the baseline.

**Measurement correction (diagnosis, 2026-12-20):** the first Phase 2 measurement showed browser Deshacer at dense 500 going from 440 ms to 3830 ms. It was not a regression: Deshacer does not regenerate the map. The harness waited for a late painted frame that sometimes arrives about 3.8 s after the click, in the old and the new build alike (3 runs each; the page's own JS took about 450 ms). The harness now waits for the page to be idle first, reports the JS time and the time to the painted frame separately, and takes the median of 3 for actions under 1 second. The table above uses those corrected numbers (JS time, median of 3). Notes: `.superpowers/sdd/.../phase2-deshacer-diagnosis.md` (local).
**Criteria covered:** none new (memory and commit cost of undo).
**Pending / notes (Minor, deferred):** position arrays are kept by reference in journal entries (always assign fresh arrays); no store-level test undoes a mixed sequence of removal + `setPositions` + update; the CSV is parsed twice in the topbar.

## Optimization, Phase 3: Loading screen and fast layout — 2026-12-20 — approved by user: yes

**Built (Tasks 5-9b):**
- Task 5: loading screen (overlay with message, progress and `Cancelar`; the rest of the page is `inert` while it shows).
- Task 6: `buildLinks` works from the relations instead of testing every pair.
- Task 7: layout computed in slices, so the window stays responsive and the task can be cancelled.
- Task 8: Barnes-Hut approximation above 300 nodes; maps of 300 characters or fewer give the identical layout as before.
- Task 9: loading screen wired to generate map, open file, save and CSV import.
- Task 9b (added after the Task 9 browser run, not in the first plan): `parseRole` went from O(n^3) to O(n^2) (found by a diagnosis; this was the cause of the 120 s load) and the overlay is painted before parsing files over 1 MB.

- Task 9c (added at the user's request after testing dense-500): every map node has the same fixed radius (20) instead of `16 + 3*sqrt(degree)`; relations are shown only by the lines. The look of every map changes on purpose; positions do not.

**Findings from the user's manual test (2026-12-20), with `dense-500.json` (500 characters, every pair related, a synthetic worst case):** not a regression (the baseline build looks and loads the same). The nodes overlapped because the radius grew with the degree (fixed by Task 9c) and a fully connected role collapses into a disc about 400 units wide (about 16 units per node). The user then saw 2-second freezes on zoom in/out and on hiding a character (the headless harness measured about 14 ms per zoom frame and about 420 ms per hide, so the real window needs a measurement of its own). The user agreed to do this at the start of Phase 5: draw the map into a cached image while zooming or panning, a cheaper rebuild when hiding a character, simplified links for very large roles. A realistic sample (`realistic-400.json`, 400 characters, about 6 relations each) loads in 0.75 s, generates in 0.7 s and edits in 94 ms.

**Design change during this phase (user, 2026-12-20):** the autosave will be timed instead of per change: every X minutes (1 minute default and minimum, up to 60 in a new Opciones dialog, or disabled), only when something changed, and nothing is written when the page closes. It is written in the spec and the plan (Tasks 11 and 11b of Phase 4) and not built yet.
**Checks:** `npm test` -> 15 files, 240 tests passed. `npm run build` OK, `dist/index.html` 58.18 kB (gzip 21.54 kB), 0 matches for `<script src=` / `<link rel="stylesheet"`. `npm run bench` (Node, one profile at a time, `node --expose-gc`) and `npm run bench:browser` for dense 500, dense 1000, sparse 2500 x 20 and sparse 5000 x 20 (`BENCH_STEP_TIMEOUT_MS=60000`); dense 1000 stopped at the pan step (about 25 s per frame, outer 580 s bound), so its pan, zoom, scroll, hide/show, reload rows are missing.

**Node, before (Phase 1) -> after:**

| Profile | buildLinks | computeLayout (600 it) | serializeRole |
| --- | --- | --- | --- |
| dense 200 | 14 -> 23 ms | 0.5 -> 0.45 s | 16 -> 15 ms |
| dense 500 | 90 -> 167 ms | 3.3 -> 2.8 s | 147 -> 150 ms |
| dense 1000 | 0.5 -> 0.84 s | 14.2 -> 10.7 s | 0.6 -> 0.69 s |
| sparse 1000 x 20 | 0.6 s -> 16 ms | 3.0 -> 1.3 s | 0.5 -> 1.2 s (noisy) |
| sparse 2500 x 20 | 4.6 s -> 44 ms | 17.0 -> 3.7 s | 4.0 -> 8.7 s (noisy) |
| sparse 5000 x 20 | 20.8 s -> 95 ms | 66.4 -> 8.6 s | 34.5 -> 36.7 s |

Dense buildLinks is the same within noise (every pair has a relation, 477k links at 1000). Serialize did not change in this phase (Phase 4).

**Browser, before (Phase 1) -> after:**

| Profile | Cargar | Generar mapa total (longest block) | edit one cell (JS) |
| --- | --- | --- | --- |
| dense 500 | 8.6 -> 5.2 s | 4.1 s (4.1 s) -> 9.0 s (0.45 s) | 745 -> 420 ms |
| dense 1000 | 48 -> 18.8 s | 24.5 s (24.5 s) -> 43.9 s (2.1 s) | 4.0 -> 2.1 s |
| sparse 2500 x 20 | 120 -> 13.3 s | 26.1 s (26.1 s) -> 12.5 s (6.7 s) | 7.3 -> 7.2 s |
| sparse 5000 x 20 | not loaded in 10 min -> 45 s | not reached -> 44.0 s (31.4 s) | 30.4 s |

Pan/zoom/scroll frames stay fast (dense 500 14 ms, sparse 2500 8 ms, sparse 5000 13 ms). Reload and restore still fails for sparse 2500 and 5000 (autosave quota alert), as in the baseline; dense 500 restores in 4.2 s (2.7 MB autosave).

**What improved:** loading big files (sparse 2500 120 s -> 13 s; sparse 5000 now loads in 45 s); buildLinks and computeLayout for sparse roles; the freeze during Generar mapa for dense 500/1000 (longest block 24.5 s -> 2.1 s at dense 1000) and sparse 2500 (26.1 s -> 6.7 s). Dense Generar mapa takes longer in total because the work is sliced so the window can repaint (dense 1000 43.9 s vs 24.5 s).
**What remains slow, and the phase that fixes it:**
- Autosave serialization (sparse 5000 36 s, sparse 2500 8.7 s) and the quota failure (dense 1000, sparse 2500, sparse 5000): Phase 4.
- Dense 1000 map redraw of about 477k links, `buildModel` (about 1.5 s) and notifying subscribers; this also explains the 2-30 s of every edit / Deshacer at 1000+ and the 31 s longest block of sparse 5000 and 6.7 s of sparse 2500 in Generar mapa: Phase 5.
- `addCharacter` O(n^2) name check: Phase 5 candidate.
**Not measured:** the browser harness does not report whether the overlay appears nor the time until the app is usable after the load beyond "Cargar"; responsiveness under the overlay is only inferred from the longest main-thread block. The `.exe` was not tested.

**Manual checks for the user (Phase 3 gate):**
1. Generate the map of the example role: no overlay flash, same map as before.
2. Open a large role and watch the progress; cancel once; let it finish once. Sample files (not in git, regenerate with the one-liner below): `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/samples/dense-500.json` (1.4 MB) and `.../samples/sparse-2500.json` (31 MB). `bench/out` is not git-ignored, so they were not written there. There is no npm script that writes a role file; to make one, from the project folder: `node -e "import('./bench/generate.js').then(async g=>{const f=await import('./src/model/fileFormat.js');require('fs').writeFileSync('sparse-2500.json',JSON.stringify(f.serializeRole(g.createSparseRole(2500,20))))})"` (use `createDenseRole(500)` for the dense one).
3. The window never shows "no responde" in the browser, nor in the `.exe` built with `npm run build:exe`.
**Criteria covered:** none new.

## Optimization, Phase 4: Timed autosave in IndexedDB — 2026-12-20 — approved by user: yes

**Built (Tasks 10, 11, 11b, 12):**
- Task 10: IndexedDB storage module (`src/model/storage.js`): one atomic transaction per save, one record per role plus a `meta` record, and a revision number that detects a second tab having written in between (stale-tab conflict).
- Task 11: timed autosave (`src/model/autosave.js`, wired in `src/main.js`): a tick every X minutes that writes only if something changed; nothing is written when the page closes. Migration from the old `localStorage` copy: the data is written to IndexedDB and verified by reading it back; the old copy is never deleted or changed; if the read-back fails, IndexedDB is cleared so the next start still finds the old copy. Startup is asynchronous, under the loading screen ("Cargando tus listas…").
- Task 11b: `Opciones` dialog (`src/ui/options.js`) with the autosave interval: Desactivado, 1, 2, 5, 10, 15, 30 minutes and 1 hour (default 1 minute).
- Task 12: size and write-time measurements in real Chrome (below).

**Design decisions / changes the user asked for in this phase:** autosave is timed instead of per change (1 minute default and minimum, up to 1 hour, or disabled); nothing is written when the page closes (the browser's "unsaved changes" warning stays for the file); the edit path no longer serializes any role; the `.exe` build is left to the end (after all phases). Storage moved from `localStorage` (5 MB quota) to IndexedDB so large roles can be kept.
**Checks:** `npm test` -> 20 files, 287 tests passed. `npm run build` OK, `dist/index.html` 65.26 kB (gzip 23.58 kB), 0 matches for `<script src=` / `<link rel="stylesheet"`. The `.exe` was not built or run.

**Autosave, before (Phase 1/3) -> after (headless Chrome, temporary profile, timers shortened 10x so the real tick fires; `task13/t13.mjs`, derived from Task 12):**

| Profile | Autosave write (before) | Write -> commit (after) | Longest main-thread block in the write | Stored size | Reload and restore (before -> after) |
| --- | --- | --- | --- | --- | --- |
| dense 500 | per change, 2.7 MB in localStorage | 334 ms | 313 ms | 7.0 MB | 7.5 s (Phase 1) / 4.2 s (Phase 3) -> 0.64 s |
| dense 1000 | FAILED, quota alert | 1.7 s (mostly off the main thread) | none above 150 ms | 38 MB | no autosave -> 22.4 s |
| sparse 1000 x 20 | per change | 24 ms | none above 150 ms | 0.7 MB | 6.7 s -> 0.12 s |
| sparse 2500 x 20 | FAILED, quota alert | 62 ms | none above 150 ms | 2.1 MB | no autosave -> 0.24 s |
| sparse 5000 x 20 | serialize 36 s, never loaded | 139 ms | none above 150 ms | 4.3 MB | no autosave -> 0.60 s |

No alert or dialog appeared in any run. Restore time is measured from `page.reload` until the characters counter shows the full count. Each profile was run once.

**Edit cost (browser harness, real page; autosave no longer on the edit path), before Phase 4 -> now (JS time, median of 3):**

| Profile | edit one matrix cell | Deshacer |
| --- | --- | --- |
| dense 500 | 420 ms (Phase 3) -> 280 ms | 419 ms (Phase 2) -> 281 ms (painted frame about 3.8 s, the late-frame effect already documented in Phase 2) |
| sparse 1000 x 20 | 718 ms (Phase 2) -> 28 ms | 1.1 s (Phase 2) -> 25 ms |

Same run: dense 500 Cargar 4.8 s, Generar mapa 8.4 s (longest block 0.29 s), pan 15 ms/frame, zoom 21 ms avg (max 224 ms), hide + show about 0.3 s JS each; sparse 1000 Cargar 2.2 s, Generar mapa 2.5 s, pan 4 ms, zoom 3 ms, hide + show 32/36 ms JS. The remaining 280 ms at dense 500 is the map redraw and `buildModel` (Phase 5).

**What remains slow, and the phase that fixes it:**
- Dense 1000 reload and restore (22 s): it is the app building its in-memory form from the stored 38 MB, not IndexedDB; same cause as the load of big files. Phase 5.
- Map redraw, `buildModel` and notifying subscribers on every edit, hide and Deshacer at dense sizes (dense 500 about 0.3 s, dense 1000 seconds); the 2 s freezes on zoom and on hiding a character reported by the user: Phase 5.

**Not measured:** the `.exe`; two real tabs (the stale-tab check is covered by tests, not by the headless run); the real browser profile of the user (migration from their real `localStorage` data); the interval options other than the shortened default; sparse 2500 restore in a private window with the 31 MB sample file (the numbers above use a generated role of the same shape).
**Stale harness (pending note, `bench/browser/run.js` not edited):** (1) the `reload and restore` step still reads `localStorage['friends:roles']` and fails with "autosave stored nothing"; it should wait for an autosave tick (shorten timers as `t13.mjs` does or use the 1-minute interval), read the IndexedDB `roles` store size and then reload. (2) The step `loadFile` looks up the file input right after `load`; with the asynchronous startup the input does not exist yet and the run fails with "Cannot read properties of null (reading 'uploadFile')", so it must wait for the selector. For this entry a patched copy outside the repo (`task13/run13.mjs`) was used for the edit/Deshacer rows.
**Pending / notes (Minor, deferred, from the local ledger):**
- Task 10: `onblocked` resolves null but the pending open request can later succeed on an unheld connection (close it in `onsuccess`; matters if VERSION > 1); `put`/`delete` inside request callbacks could be wrapped in try/catch + `tx.abort()` to keep the console clean; redundant `const result = await run; return result` (`storage.js` about 292-323) and function-scope `keys`; missing tests: invalid meta / order mismatch -> unreadable, save before load on a non-empty store -> conflict, open onblocked/onerror. Note: `save` never writes a role that is in `roles`, not in `changedIds` and not yet stored, so the caller passes all ids on the first save and on migration; a save before any load on a non-empty store returns conflict (startup always loads first).
- Task 11: migration failure shows the generic "autosave unavailable" message; the `inFlight` chain grows if a save never settles; `clear()` guard gap (a second tab that wrote between this tab's save and its load can pass the guard, a window of milliseconds); `undo()` ignores `clear()`'s result (a double failure can leave data hiding the legacy copy); `vi.unstubAllGlobals` not in `finally` in the `stop()` test.
- Task 11b: the `Cerrar` button of Opciones is left-aligned (reused `.tutorial-actions button:first-child{margin-right:auto}`) unlike the tutorial dialog; the topbar wraps "Modo claro" to a second row at 1200 px; `button('Opciones',()=>{})` + `mountOptions` handler is roundabout; no tests for stored array/string settings; the `dialog[open]` guard also blocks opening Opciones while the tutorial is open.

**Manual checks for the user (Phase 4 gate):**
1. SAFETY FIRST: before opening the new build with the real lists, press `Guardar` on each real list to keep a file copy. The migration never deletes the old copy in the browser storage, but a file copy is the safest.
2. Open `dist/index.html` in the same browser you normally use for the app. All your lists are there (migrated from the old storage). On the first start the loading screen "Cargando tus listas…" shows briefly.
3. Make an edit. The badge "Sin guardar en archivo" is unchanged. Wait more than 1 minute and reload: the edit is still there.
4. Make an edit and close the tab right away: the browser warns about unsaved changes (file). By design, that edit is NOT in the autosave.
5. Open `Opciones`, choose another interval and reload: the choice is kept. Choose `Desactivado`, edit, wait 3 minutes and reload: the edit is gone. Set 1 minuto again: within the next minute the pending edit is saved (reload to confirm).
6. Open two tabs of the app at once. Edit in one, wait a minute, then edit in the other: the stale-tab message appears.
7. Large file: in a PRIVATE window open `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/samples/sparse-2500.json` (31 MB). Before it failed to autosave (alert); now it should save after the first minute without any alert, and a reload restores it quickly (measured with a generated sparse 2500 x 20 role: 0.24 s after reload).
8. The `.exe` is not part of this gate (it is built after Phase 6).

## Optimization, Phase 5: Measure and fix the rest — 2026-12-20 — approved by user: yes

**Built (Tasks 13a, 13, 14):**
- Task 13a: the browser harness (`bench/browser/run.js`) repaired for the asynchronous startup (waits for the file input) and for the IndexedDB restore check (reads the stored record instead of `localStorage`); added an "app ready" row.
- Task 13: measurements of every action on dense 1000 and sparse 5000 x 20 in the built page (table below).
- Task 14: `buildModel` walks the relations once without splitting every key; the map model is not rebuilt when the notify did not change the role (for example after `Guardar`).

**Not needed (rows measured "ok"):** drawing the map into a cached image while panning/zooming, rendering only the visible rows of the character list, and a faster `removeCharacter`/`buildLinks`. The user, testing the Phase 4 build, also reported zoom, clicking, panning and hiding characters fine with the dense and sparse samples.
**Checks:** `npm test` -> 20 files, 294 tests passed. `npm run build` OK, `dist/index.html` 65.64 kB (gzip 23.72 kB); CSS and JS are inline (the only `rel="stylesheet"` match is the inlined style tag; 0 `<link>` and 0 `<script src=`). The `.exe` was not built.

**Before (Task 13) -> after (Task 14), dense 1000 in the built page:**

| Action | Before | After |
| --- | --- | --- |
| Hide a character | 1329 ms | 677 ms |
| Show a character | 1351 ms | 661 ms |
| Edit one cell | 1350 ms | 672 ms |
| Deshacer | 1340 ms | 714 ms |
| Remove a character | 1852 ms | 1208 ms |
| CSV import, 1000 rows | 1526 ms | 851 ms |
| Guardar | 2100 ms | 781 ms |
| Last block of Generar mapa | 1312 ms | 666 ms |

Node: `buildModel` dense 1000 about 1.5 s -> 0.8 s; sparse 5000 x 20 187 -> 86 ms. Sparse 5000 rows were already "ok" except `Guardar`.

**Rows that are NOT "ok" after the phase (the gate says "ok on every row"; stated plainly):**
1. Remove a character at dense 1000: 1.2 s, slightly above the 1 s rule. The sample is a synthetic fully connected role (999,000 relations); the cost is the rebuild (0.8 s) plus the scan in `removeCharacter` (0.54 s in Node).
2. `Guardar` of sparse 5000: about 30 s and 119.7 MB. This is the known limit of the v1 file format (two n×n arrays) and was not changed, by decision; version 2 of the maps-and-timeline project is to solve it. `Cargar` of that file works (1.4 s).
3. Dense 1000 hide, show, edit and Deshacer are still about 0.7 s: under the rule, but not instant.
4. The dense 1000 restore after reloading takes about 22 s (rebuilding from a 38 MB record behind the loading screen), unchanged: it is layout/model work behind the overlay.

**Known and left as is:** `Cargar` and `Generar mapa` totals at dense 1000 (18-21 s) are work behind the loading screen, not a single blocking action.

**Pending / notes (Minor, deferred, from the local ledger):**
- Task 13a: the restore check proves a record with the right character count exists, not that it holds the latest edit; the harness accepts the `beforeunload` dialog.
- Task 14: the `indexOf` key split lacks a `cut<0` guard (theoretical, ids are UUIDs); `MAX_LABEL` is duplicated in tests; the split-count guard could be brittle; no test of the `mountMap` subscriber on `markSaved` mid-press (only the tracker unit tests). Also noted: the skip applies only after `markSaved` (hide/show change the drawn map, so they must rebuild); `markSaved` mid-drag no longer cancels the drag.

**Manual checks for the user (Phase 5 gate):**
1. Run `npm run build`, open `dist/index.html` in a PRIVATE window and use `Cargar` with `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/samples/dense-500.json`, then (in turn) `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/samples/sparse-2500.json`.
2. Scroll the matrix, edit a cell, press `Deshacer`, hide and show a character, remove a character: each reacts within about a second (dense 500) or instantly (sparse 2500).
3. Pan, zoom and click characters on the map.
4. Import a CSV of many rows (any CSV you already have will do).
5. Press `Guardar` on `sparse-2500.json`, then `Cargar` the saved file to check it works (it takes a while; the file is about 31 MB).
6. With the realistic sample `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/samples/realistic-400.json` everything is immediate.

### Measurements (Task 13)

Measured 2026-12-20 on branch `optimization` (HEAD d8b154b), built `dist/index.html`, headless Chrome with a temporary profile (headed Chrome gave the same numbers for pan, zoom, scroll, list and hide). Times are medians of 3 unless the action is slower than 1 s (then one run). "fix" = one action blocks the window for more than 1 s or fails.

| Action | dense 1000 | sparse 5000 x 20 | Verdict | What dominates (fix rows) |
| --- | --- | --- | --- | --- |
| Scroll matrix (30 steps, frame time) | 6.6 ms avg, max 9 | 6.3 ms avg, max 8 | ok | |
| Open cell editor | 0.9 ms JS, 18 ms painted | 0.7 ms JS, 7 ms painted | ok | |
| Pan map (30 steps, frame time) | 112 ms avg, max 192 (headed 114 / 188) | 16 ms avg, max 28 (headed 15 / 24) | ok (dense is choppy, about 9 frames/s) | |
| Zoom map (30 steps) | 47 ms avg, max 54 (headed 48 / 67) | 15 ms avg, max 22 (headed 14 / 18) | ok | |
| Open Personajes tab (all characters) / select a row | 33 ms / 27 ms painted (1000 rows) | 88 ms / 70 ms painted (5000 rows) | ok | |
| Remove a character with many relations (UI, 1998 / 63 relations) | 1.85 s JS, 1.90 s painted | 304 ms JS, 336 ms painted | fix (dense) | `buildModel` 1.1 s + `removeCharacter` scan 0.54 s |
| `removeCharacter` alone (Node) | 543 ms | 46 ms | ok | |
| `buildLinks` (Node) | 880 ms (3 runs 872-903) | 95-108 ms | ok (dense is close to the limit) | |
| `buildLinks` in the app before the overlay can paint (Generar mapa) | block 0-856 ms, overlay appears 871 ms after the click | block 0-108 ms, overlay 354 ms after the click | ok (dense 86% of the 1 s limit) | |
| Guardar (.json v1) | 2.1 s block, 5.3 MB | 30.2 s block, 119.7 MB, no failure | fix (dense); sparse = known v1 limit | dense: `buildModel` 1.16 s (markSaved notify) + `serializeRole.relation` 0.55 s; sparse: `serializeRole.relation` 28.6 s of 31.8 s (50 M key lookups) |
| Cargar of that file back | 2.4 s, 999 characters | 1.4 s, 4999 characters, no failure | ok (overlay is up) | |
| Hide one character | 1.33 s JS, 1.38 s painted | 200 ms JS, 224 ms painted | fix (dense) | `buildModel` 1.1 s per notify (2.2 s in hide + show), `getRelation` 0.2 s |
| Show one character | 1.35 s JS, 1.40 s painted | 201 ms JS, 229 ms painted | fix (dense) | same |
| CSV import of 1000 rows | 1.5 s to the new count, 3.1 s to idle (first run), 1.6 s (profiled run) | 0.44 s | fix (dense) | `buildModel` in the store subscriber 1.16 s; the 1000 new characters have no position, so the model does not change |
| Harness: Cargar | 17.8 s (longest blocks 1.86, 1.33 s) | 13.6 s (longest block 1.0 s) | ok (user: loads fine) | layout; overlay is shown |
| Harness: Generar mapa | 20.7 s total, longest block 1.70 s | 13.5 s total, longest block 0.25 s | fix (dense) | the last block after the layout: commit then `buildModel` + redraw (1.3-1.4 s); layout `iterate` 11 s is spread over slices |
| Harness: edit one cell | 1.35 s JS, 1.40 s painted | 158 ms JS, 177 ms painted | fix (dense) | `buildModel` 1.07 s + `getRelation` 0.22 s |
| Harness: Deshacer | 1.34 s JS, 1.39 s painted | 156 ms JS, 171 ms painted | fix (dense) | same (`buildModel` in the notify) |
| Harness: reload and restore | 5.4 s to usable | 0.54 s to usable | ok | |

Not a "fix" by the 1 s rule but worth knowing: dense 1000 pan at 112 ms/frame is the map redraw of 477,310 links (the user judged pan and zoom fine in their real window).

**Rows marked "fix" (all dense 1000, one root cause):** remove a character, Guardar, hide, show, CSV import, Generar mapa (last block), edit one cell, Deshacer. Every one of them runs the map subscriber in `src/ui/map.js`, which calls `buildModel(role)` on every store notify. At dense 1000 `buildModel` walks 999,000 relation keys (`split`, two `getRelation` calls, a string `seen` set) and costs 1.1-1.4 s each time (CPU profile, self time). Sparse 5000 has no fix row except the Guardar limit below.

**Known v1 limit:** `Guardar` of sparse 5000 takes 30 s (119.7 MB file, 25 M cells in `matriz` and again in `tipos`), no failure. The profile puts 28.6 s in `serializeRole`'s `relation(a, b)` closure (a template-string key per cell, 50 M lookups). `Cargar` of the same file works (1.4 s, 4999 characters, no failure). It exceeds 5 s, so it is the known v1 limit that version 2 (maps-and-timeline project) solves; the format is not touched.

The full report with the CPU profiles was a local, git-ignored file that was not kept.

## Optimization, Phase 6: Final verification (Task 15 Step 1) — 2026-12-21 — approved by user: yes

Verified on branch `optimization`, HEAD 92549b8 (code last changed in 6d8532e; `npm run build` re-run first: `dist/index.html` 65.64 kB). No product code changed, nothing committed. Browser version only: Chrome (headless, temporary profile deleted afterwards) and, where stated, Edge (same rule). The `.exe` was not built or run. Scratch scripts and logs: `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/phase6/` (`m3.mjs` = Task 13b driver plus an "add a character" step; `t4.mjs` = restore and migration checks with generated roles; the Task 9 `drive.mjs`, Task 11 `t11.mjs` and Task 11b scripts were reused).

| # | Criterion | Result | Evidence | Notes |
| --- | --- | --- | --- | --- |
| 1 | Add, edit, delete, edit cells, undo, hide/show, CSV import: no crash, no single blocking action over about 1 s without the loading screen | met with note | `npm run bench:browser -- --profile "dense 500"`: edit 147 ms, Deshacer 141 ms, hide 155 / show 141 ms, reload and restore 589 ms; `"sparse 1000 x 20"`: edit 18 ms, Deshacer 15 ms, hide 21 / show 19 ms, restore 120 ms. `m3.mjs` (quiet machine), dense 1000: add 740 ms, edit 713, Deshacer 702, hide 681, show 719, CSV import (1000 rows) 932 ms; remove a character 1309 ms (run 1). Sparse 5000 x 20: add 195 ms, edit 91, Deshacer 100, hide 117, show 124, remove 237, CSV 372 ms; no crash, no page error in any run. Edge, sparse 2500 x 20: add 98 ms, edit 38, Deshacer 40, hide 56, remove 115, CSV 226 ms. Phase 5 numbers (still current) agree. | Over 1 s, as already documented: remove a character at dense 1000 (1.2-1.3 s, fully connected 999,000-relation sample); `Guardar` of sparse 5000 about 30 s (measured 41.9 s in `npm run bench`, `serializeRole`; known v1 file limit, not changed). In one noisy first dense 1000 run (another script was running) add took 1.26 s and hide/show 0.8-1.0 s; the quiet re-run (`dense1000-run2.log`) gave the 0.7 s values above, so those rows sit at 0.7 s but are not instant. Loads (18 s dense, 14 s sparse) are behind the loading screen; the longest single block while loading was 1.8-2.0 s dense and 1.07 s sparse. |
| 2 | Generar mapa shows the overlay with a moving percentage, Cancelar changes nothing, it finishes | met | `drive.mjs` dense 1000: overlay "Generando mapa… 5 %" -> 10 % -> 15 %; after Cancelar: overlay gone, Deshacer state same, map canvas hash same, Generar button enabled; second run finished after 18.1 s, overlay gone, map changed, Deshacer enabled; Ctrl+Z during the overlay did nothing. Sparse 2500 x 20: 13 % -> 25 % -> 38 % -> 50 %; same Cancelar result; finished in 6.8 s. No dialogs. | The load overlay is indeterminate ("Cargando archivo…"), by design. |
| 3 | 60 undo steps do not make memory grow with the role size | met | `node --expose-gc bench/bench.js --only "dense 1000"`: heap delta after 60 commits -0.3 MB; `--only "sparse 5000 x 20"`: -1.8 MB (same as Phase 2). Commit 0.1 ms, undo 0.0 ms at both sizes. | |
| 4 | Autosave restores exactly; no change = no write; Desactivado = no write; `localStorage` migrates without loss | met | `t4.mjs`, Chrome and Edge, 13/13 each: a generated sparse 1000 x 20 role (1000 characters, 19,824 non-zero cells) and a dense 200 role (39,800 cells) are loaded, an autosave tick passes (timers divided by 10), the page is reloaded; the role is shown again and `Guardar` before vs after the reload gives the same fingerprint (name, characters, matrix, types, positions) and equals the generated role. Migration: v1 payload in `friends:roles` built with `serializeRole` from generated roles (300, 80 and 50 characters; 2958 / 6320 / 236 cells): all three in IndexedDB, active role shown, each role identical to its source, `friends:roles` byte-identical after migration and after a reload. `t11.mjs` 17/17 in Chrome and 17/17 in Edge (first tick, edit + tick + reload, no write before the tick, two-tab conflict message, blocked IndexedDB). Task 11b script (`d11b.mjs`, Chrome and Edge): no edit over 8 s = 0 writes; Desactivado, edit, 20 s (3 ticks) = no write (null); back to 1 minute = the edit is written at the next tick (5.99 s). Harness reload at dense 500 and sparse 1000 restored the same role name and count. | Restore at dense 1000 / sparse 5000 was measured in Phase 5 (5.4 s / 0.54 s to usable; harness dense 1000 about 22 s in the Phase 4 entry); the byte-exact fingerprint check used the two smaller profiles. Edit then immediate reload is not restored by design (the unsaved-changes warning fires). |
| 5 | Maps up to 300 characters identical to today's | met | `npx vitest run tests/force.test.js`: 34 passed, including `golden: layouts up to 300 nodes are unchanged` (40 nodes seed 1, 300 nodes seed 7). `git archive 3d651d5 src` into a temp folder: the example role (8 characters, 16 links) laid out by the branch-start `computeLayout` and by HEAD: position values equal (`JSON.stringify` of the values identical; the character ids differ only because `createExampleRole` generates random ids). | The golden numbers were recorded from the branch-start code, so they also cover seeds and sizes the example does not. |
| 6 | All tests pass; new tests cover the listed areas | met | `npm test`: 20 files, 294 tests passed. Coverage: undo entries `tests/journal.test.js` (9), `tests/store.test.js` (31), `tests/history.test.js` (4); sliced layout equals sync `tests/force.test.js` (`computeLayoutAsync`, `createLayout`: "gives the same positions as computeLayout (40 and 400 nodes)", "computeLayoutAsync equals computeLayout with theta and exactBelow options"); Barnes-Hut quality `tests/force.test.js` (`Barnes-Hut above 300 nodes`: two cliques stay apart, finite coordinates at 350 and 5000 nodes, "within 10% for 95% of nodes at theta 0.8, equal at theta 0"); storage migration `tests/migrate.test.js` (9), `tests/legacyStorage.test.js` (11), `tests/storage.test.js` (16), `tests/autosave.test.js` (16); loading screen timing rule `tests/loading.test.js` (`createOverlayTimer`, `withLoading overlay timing`, 12). | |

**Not verified:** the `.exe` (not built, by instruction); migration of the user's real browser data (only generated roles were used; the real `friends:roles` and `%LOCALAPPDATA%\friends` were never touched); two real tabs with a real user (the two-tab conflict was driven by two pages of one temporary profile); Edge for dense 1000 and sparse 5000 (Edge ran sparse 2500, autosave, migration and conflict checks only; `npm run bench:browser` supports Chrome only); exact byte-level restore at dense 1000 and sparse 5000 (count-level restore was measured in Phase 5).

**Not met:** none of the six criteria is outright unmet. Two documented exceptions to criterion 1: removing a character at dense 1000 takes 1.2-1.3 s, and `Guardar` of sparse 5000 takes 30-42 s (known v1 limit).

**Final whole-branch review (Task 15 Step 3, most capable reviewer model, 2026-12-21):** verdict "ready after fixes"; no path that loses or corrupts data. It compared the layout, `buildLinks`, the file parser and the serializer against the commit the branch started from (3d651d5) with scripts: equal up to 300 characters, v1 file format byte-identical. A mixed undo sequence (remove with relations, positions, update, CSV import, hide/show, rename, a throwing commit) restores the exact role.
- **Fixed (commit `3b3ba2e`, scoped re-review approved):** `Guardar` of a role with more than 500 characters froze the window with no overlay (the 300 ms timer cannot fire during the synchronous serialization); now the overlay is painted first (sparse 2500: overlay visible when the work starts, save about 7 s; the example role never flashes it). The autosave passes a copy of the roles array. A comment in `journal.js` says position arrays are kept by reference.
- **Open, decision of the user:** if the user keeps using an old copy of the app in the same browser profile after the migration, the new build shows the older migrated snapshot without a warning (nothing is deleted). Options: no code (press `Guardar` on each list in the old copy and `Cargar` in the new one, delete leftover test roles) or a code change (store a fingerprint of the old copy at migration and warn once at startup when it differs).
- **Minor, kept as notes:** the "Sin guardar en archivo" flag comes back after a reload even after `Guardar` (safe side); startup mounting at dense 1000 has no overlay (about 0.8 s); the tutorial does not mention the autosave interval; double alert on memory failure; `requestAnimationFrame` has no timeout fallback for a hidden tab; the deferred minors of every task (local ledger) were triaged by the reviewer: none must be fixed before use.
**Left for the end (by the user):** the `.exe` (`npm run build:exe`, and its check against `%LOCALAPPDATA%\friends`, asking the user first), and the user's own test with their real lists (press `Guardar` on each list first).

**Phase 6 closing (2026-12-21):** the user approved Phase 6 and closed the optimization plan. Decision on the one open review item: **no code** for the "old and new build in one browser profile" case; the recommendation stands (press `Guardar` on each list in the old copy, `Cargar` it in the new build, delete leftover test roles). The new `.exe` was built with `npm run build:exe` (`release/Mapa de relaciones.exe`, 49.7 MB); it was NOT run, so `%LOCALAPPDATA%\friends` was not touched. Its checks (IndexedDB persistence under WebView2, first migration of the old data) are left to the user's own use.

## Optimization: concluded — 2026-12-21 — approved by user: yes

Summary of the work (plan `docs/superpowers/plans/2026-12-20-optimization-implementation.md`, design `docs/superpowers/specs/2026-12-17-optimization-design.md`, branch `optimization`):

| Area | Result |
| --- | --- |
| 300-character cap | removed; roles of 1000 dense and 5000 sparse characters work |
| Undo | journal of entries; 60 steps do not grow with role size (heap change about 0 at dense 1000) |
| Map generation | sliced, with progress and Cancelar (no side effects); Barnes–Hut above 300 characters; maps of 300 or fewer identical to before (golden tests) |
| Loading screen | map generation, loading and saving files, CSV import, startup |
| Autosave | timed (1 minute default, up to 60 or Desactivado), IndexedDB, writes only when something changed, nothing on close; migration from the old `localStorage` copy that never deletes it |
| Node size | fixed radius (user decision) |
| Known limits | removing a character at dense 1000 takes 1.2 s; `Guardar` of a 5000-character role takes 30-42 s (v1 file format, 120 MB) |

**Tests carried out (all recorded above with numbers):**
- Automated: `npm test` 299 tests in 21 files at the end (golden layout tests, sliced = sync layout, Barnes–Hut, journal and undo, storage, migration, timed autosave, loading screen, parser); `npm run build` (single `dist/index.html`, 65.9 kB, no external requests).
- Node benchmark (`npm run bench`): parse, layout, model, undo and memory at dense 1000 and sparse 5000.
- Browser benchmark (`npm run bench:browser`, Chrome with a temporary profile; Edge for sparse 2500, autosave, migration and two-tab checks): every action timed per phase (Phases 1-5) and the six success criteria walked in Phase 6.
- Equivalence checks against the commit where the branch started (layout, links, parser, serializer): byte-identical up to 300 characters.
- Reviews: a task review for each task, and a final whole-branch review (one fix wave, `3b3ba2e`, and a scoped re-review, both approved).
- User checks: dense and sparse samples in the browser (zoom, click, pan, hide, undo), real use of the timings in Phases 3-5.
- Not verified: the `.exe`, the user's real data migration, two real tabs at once, byte-exact restore at dense 1000 and sparse 5000 (counts only).

## Standards review (web and security) — 2026-12-21 — approved by user: yes (2026-12-22)

Checked against OWASP ASVS and the Web Frontend Security cheat sheet, Microsoft's WebView2 security guidance and the local-first principles (Ink & Switch), by reading the code:
- **Met:** no network requests in `src` (no `fetch`, WebSocket or external URLs) and nothing is sent anywhere; no `innerHTML`, `eval` or `document.write`; imported files are validated and a file with `__proto__` keys is rejected (tested, no pollution); no CSV export, so no formula injection; the `.exe` blocks navigation outside its own address, blocks new windows, disables DevTools, browser shortcuts, SmartScreen lookups and the browser menu, exposes no host objects or web messages, serves only the embedded page, and recovers when the page process fails; no encryption in client code (as advised); data stays on the device, saved as an open, documented JSON file with import from JSON and CSV (no lock-in), and the user keeps the file copy.
- **Gaps (not built, to decide with the user):** (1) no Content Security Policy in `index.html` (fixed the same day, see the entry below); (2) no CSV export (fixed the same day, see below); (3) no accessibility audit yet (the loading screen announces itself, but a full WCAG check was not done; done on 2026-12-22, `docs/accessibility-audit.md`); (4) the data on disk is not encrypted (acceptable for a local app; the OS account protects it); (5) the WebView2 runtime comes from Windows (Evergreen), so it updates itself.

## Post-optimization: Content Security Policy and CSV export — 2026-12-21 — approved by user: yes (2026-12-22)

Both asked for by the user after the standards review.
- **Content Security Policy:** a `<meta http-equiv="Content-Security-Policy">` in `index.html`: `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'` (the single-file build needs inline script and style; nothing else is allowed, so the page cannot make requests). It also applies inside the `.exe`, which serves the same page.
- **Exportar CSV** (button in the top bar, my design call: the character list, not the matrix): columns `nombre`, `color` and one per property key, separator `;`, UTF-8 with BOM, cells that start with `= + - @`, tab or CR get a leading `'` (formula injection guard; such a name keeps the apostrophe if re-imported). `src/model/csv.js` `exportCharactersToCsv`, `src/ui/topbar.js`. README and tutorial mention it.
- **Tests:** `npm test` 302 tests in 21 files (3 new: format, formula guard, round trip through the importer). Built page in headless Chrome with a temporary profile: loading a 400-character role, Exportar CSV, Guardar, Opciones, Tutorial, Generar mapa and Exportar PNG produced 0 CSP violations or page errors; the CSV had the BOM and 401 lines (header plus 400). The `.exe` was rebuilt with both changes and not run.

## Search and locate, Phase 1: Search — 2026-12-22 — approved by user: yes

**Built:** `src/model/search.js` (matcher for characters and relations), `src/ui/search.js` (search state and bar), `src/ui/characters.js` (filtered list; adding a character clears the search), `src/ui/map.js` (dimming, rings, matching lines, Enter to the next match), `index.html`, `src/main.js`, `src/styles.css`; tests `search`, `searchState`, `mapSearch`.
**How:** relation search was added to the design with the user on 2026-12-22 (rules in the design doc). Differences from the plan: filtered rows are hidden, not rebuilt; the next-match centering stays inline until Phase 2.
**Public interfaces:** `parseQuery`, `matchCharacter`, `typeWords`, `searchRole(role, text, types?)` -> `{ ids, relations } | null`; `createSearch(store)` -> `{ set, get, ids, relations, count, subscribe }`; `mountSearch(el, store, search, { onNext })`; `edgeMatches`, `nextMatchNode`; `mountMap(el, store, { loading, search })` also returns `nextMatch()`.
**Checks:** `npm test` -> 24 files, 323 tests passed; `npm run build` OK (71.23 kB). Headless Chrome with a temporary profile: 400 characters (`edad 30`, `magia`, `amigos`, `P0 amigos`, no results, Enter, Esc, add, role switch), the example role (click on a character during `Lira enemigas`), 2500 characters (each query applied within the 200 ms pause plus under about 80 ms); no page errors.
**Pending / notes:** not checked in the `.exe` or in light theme; with thousands of lines the dimmed ones still add up to a visible background (same opacity as selection); CSV import does not clear the search.

## Search and locate, Phase 2: Locate — 2026-12-22 — approved by user: yes

**Built:** `src/map/viewport.js` (`centerOn`), `src/ui/map.js` (`locateStatus`, `locate`, pulse), `src/ui/contextMenu.js` (new), `src/ui/characters.js` (right click on a row, `Localizar` button in the editor, messages), `src/main.js`, `src/styles.css`; tests in `viewport` and `mapSearch`.
**How:** a character unchecked since the last generate is still drawn, so it is located as normal; "hidden" is reported only when it is not on the map. The pulse is two rings for 700 ms, skipped with `prefers-reduced-motion`.
**Public interfaces:** `centerOn(view, [wx, wy], [width, height], minScale = 1)`, `locateStatus(model, role, id)`, `map.locate(id)` -> `'ok' | 'hidden' | 'unplaced'`, `openContextMenu({ x, y, items, returnFocus })` -> close function, `mountCharacters(el, store, { search, onLocate })`.
**Checks:** `npm test` -> 24 files, 327 tests passed; `npm run build` OK (74.22 kB). Headless Chrome with a temporary profile (400 characters): right click, Esc, click outside, Shift+F10 then Enter, editor button, unplaced and hidden messages, menu kept inside the window, no pulse with reduced motion; no page errors.
**Pending / notes:** right click not checked in the `.exe` (the user checks it at the end; the button is the fallback).

## Search and locate, Phase 3: Accessibility audit — 2026-12-22 — approved by user: yes

**Built:** `docs/accessibility-audit.md`; fixes in `index.html`, `src/main.js` (tab keyboard pattern), `src/ui/characters.js` (`aria-current`), `src/ui/map.js` (canvas label), `src/ui/tutorial.js` (table corner), `src/styles.css` (`--field-border`).
**How:** axe-core installed outside the repo; keyboard, focus, reflow and contrast checked by scripts in headless Chrome with a temporary profile.
**Checks:** `npm test` -> 24 files, 327 tests passed; `npm run build` OK (74.69 kB); accessibility assertions 8/8 (7 failed before the fixes); axe leaves one best-practice note (context menu outside a landmark).
**Pending / notes:** gaps left for the user to decide are listed in the report (dragging on the map, matrix grid navigation); no real screen reader was used.

## Search and locate, Phase 4: Docs and final check — 2026-12-22 — approved by user: yes

**Built:** README, tutorial step "Explorar el mapa", design and `CLAUDE.md` handover; fixes from the final review in `src/model/search.js`, `src/ui/{search,map,characters}.js`.
**How:** one independent reviewer (subagent) read the whole branch and then the fix commit. Fixed: types with short words, three-letter plurals, punctuation inside types, connectors, slow redraws while searching a dense role, a pending search surviving a role change, the menu outliving its character, Enter not scrolling to the map in narrow windows.
**Checks:** `npm test` -> 24 files, 334 tests passed; `npm run build` OK; `npm run bench` in line with earlier figures (layout and model code unchanged); headless Chrome with a temporary profile, 2500 characters and the fixed cases, no page errors.
**Left open:** Enter says nothing when no match is on the map; after Ctrl+Z with the context menu open the focus goes to the page; hiding a character during a search on a fully connected 1000-character role takes about 1.4 s (0.7 s without a search); the accessibility gaps in `docs/accessibility-audit.md`; the `.exe` is not rebuilt.

## Timeline, Phase 1: Scene model, file format v2, measurement — 2026-12-22 — approved by user: yes

**Built:** `src/model/timeline.js` (new, scenes); `src/model/role.js` (copy-on-write, statuses, removing a character from every scene), `src/model/journal.js` (undo entries for scenes, sharing and statuses), `src/model/fileFormat.js` (version 2, version 1 still loads), `src/model/store.js` (roles without scenes get one); `bench/{generate,bench}.js` (campaign profiles); tests `timeline` (new), `fileFormat`, `generate`.
**How:** `role.relations` and `role.statuses` are the objects of the scene on screen, so the views are unchanged. A shared table is copied on the first write that changes a value. No screen for scenes yet.
**Public interfaces:** `ensureTimeline`, `currentScene`, `showScene(role, id)`, `newScene(role)`, `duplicateScene(role, id)`, `moveScene(role, id, toIndex)`, `deleteScene(role, id)`, `renameScene(role, id, {name, label})`, `setStatus(role, characterId, statusId, on)`, `saveStatusDef(role, def)`, `removeStatusDef(role, id)`.
**Checks:** `npm test` -> 25 files, 371 tests passed; `npm run build` OK (78.99 kB). Campaigns of 150 scenes, every scene with its own table (Node):

| Characters | Memory | Save file | Save / load file | Copy whole role / one scene | Remove a character |
| --- | --- | --- | --- | --- | --- |
| 50, all related | 15 MB | 4.6 MB | 0.22 / 0.18 s | 127 / 2 ms | 141 ms |
| 100 x 20 | 15 MB | 3.6 MB | 0.18 / 0.15 s | 114 / 1 ms | 103 ms |
| 300 x 20 | 58 MB | 12 MB | 0.56 / 0.51 s | 384 / 4 ms | 294 ms |
| 1000 x 20 | 116 MB | 43 MB | 2.1 / 2.0 s | 1360 / 16 ms | 1090 ms |

**Pending / notes:** switching scenes costs nothing in the model; the screen redraw can only be measured in Phase 3. The autosave still writes the whole role until Phase 2 (the last column but one shows why it changes). Approach B is not needed. Until Phase 5, try builds of this branch only in a private window. `tests/generate.test.js` was overwritten by mistake during the work and restored from git before the checks above.

## Timeline, Phase 2: Undo and autosave per scene — 2026-12-22 — approved by user: yes

**Built:** `src/model/store.js` (`showScene`; undo returns to the scene of the edit), `src/model/storage.js` (database version 2: `roles`, `scenes`, `tables`; upgrade from version 1), `src/model/{timeline,role,journal}.js` (write stamps on tables); tests `storageScenes` (new), `store`.
**How:** differs from the plan: storage itself finds what changed, so `autosave.js`, `main.js` and the `save` signature stay as they were. The upgrade copies the old role records to `backup` inside its own transaction and never deletes them.
**Public interfaces:** `store.showScene(sceneId)`, `touch(table)`, `stampOf(table)`.
**Checks:** `npm test` -> 26 files, 383 tests passed; `npm run build` OK (81.92 kB). Headless Chrome, temporary profile: data saved by the `master` build (2 roles) opened with this build, same characters, relations and positions, old records in `backup`, autosave and reload fine, no page errors. The `master` build opened afterwards says autosave is not available and does not change the data.
**Pending / notes:** save and load times of a large timeline not measured in the browser (Phase 1 figures are from Node). No screen for scenes yet. Until Phase 5, try this branch only in a private window.

## Timeline, Phase 3: Scene bar and views — 2026-12-22 — approved by user: yes

**Built:** `src/ui/timeline.js` (bar at the bottom: previous, next, slider, name, "Escenas" dialog with Nueva, Duplicar, Renombrar, Subir, Bajar, Borrar), `src/model/sceneNav.js`, `index.html`, `src/main.js`, `src/styles.css`. Fixes so the views follow the scene: the matrix editor closes when the scene changes, and "Generar mapa" commits nothing if the scene changes while it runs.
**How:** "Renombrar" asks for the name and then the label. Unavailable buttons use `aria-disabled`, so keyboard focus stays on them. The bar stays visible while the page scrolls on narrow windows.
**Public interfaces:** `mountTimeline(el, store)`, `stepScene(role, delta)`, `sceneCaption(role)`.
**Checks:** `npm test` -> 27 files, 387 tests passed; `npm run build` OK (87.47 kB). Headless Chrome, temporary profile: every action by mouse, open/choose/close and the slider by keyboard with focus returning, an edit stays in its scene and undo goes back to it, search follows the scene, same node positions in every scene, save and load keep the scenes, CSV import adds to every scene, no horizontal scroll at 320 px, dark and light screenshots. 100 characters x 20 relations, 150 scenes, matrix tab: switching takes 20 ms (median), 21 ms (worst), screen redraw included. No page errors.
**Pending / notes:** not tried with a screen reader. Statuses, "Ver cambios", the tutorial and README lines come in Phases 4 and 5. Until Phase 5, try this branch only in a private window.

## Timeline, Phase 4: Statuses on screen — 2026-12-22 — approved by user: yes

**Built:** `src/model/statusView.js`, `src/ui/statuses.js` (dialog "Estados"); statuses in the character editor, list, matrix headers and map (also the PNG) in `src/ui/{characters,matrix,map}.js`, `src/styles.css`; test `statusView`.
**How:** the color of a status underlines its symbol. "Muerto" offers no edit or delete in the dialog. Matrix cells also name the statuses for screen readers. Like the name, the symbols are hidden when the map is zoomed far out; a dead node stays gray.
**Public interfaces:** `statusesOf(role, characterId)`, `statusSymbols`, `isDead`, `nameWithStatuses(role, character)`, `statusBadges(statuses)`, `openStatusDialog(store, opener)`.
**Checks:** `npm test` -> 28 files, 391 tests passed; `npm run build` OK (94.34 kB). Headless Chrome, temporary profile: add, edit and delete a status by mouse and keyboard with focus returning, empty name message, statuses stay in their scene, list, matrix and map show them, gray node in the PNG only in that scene, relations of a dead character editable, undo, save and load, 320 px, dark and light screenshots. The Phase 3 checks pass again. No page errors.
**Pending / notes:** not tried with a screen reader. In a 44 px matrix column only about two symbols fit; the header's tooltip names them all. "Ver cambios", the example, tutorial and README lines come in Phase 5. Until Phase 5, try this branch only in a private window.

## Timeline, Phase 5: Ver cambios, example, docs, final review — 2026-12-22 — approved by user: yes (2026-12-22)

**Built:** `src/model/changes.js`, `src/ui/changeView.js`, "Ver cambios" in the bar, its view checkboxes in Opciones, highlights in matrix, list and map; example role with 3 scenes; tutorial step "Escenas y estados"; README lines.
**How:** the choice of highlighted views is saved; whether "Ver cambios" is on is not. The PNG export has no highlights. The bar takes two rows below 900 px.
**Public interfaces:** `sceneChanges(role)`, `createChangeView(store, getViews)`, `getChangeViews`, `setChangeView`, `unlinedChanges(relations, pairs, edges)`.
**Final review** (fresh reviewer, whole branch): 1 critical, 2 important, 7 minor. Fixed, each with a check that failed first: undoing "Borrar escena" lost the scene and left the history out of step; the slider jumped while dragged because its width followed the scene name; Ctrl+Z did nothing with the slider focused. Also fixed (raised from minor): focus invisible on a removed relation, change ring hard to see on red cells, a new type-only relation drawn as removed.
**Checks:** `npm test` -> 29 files, 403 tests passed; `npm run build` OK (100.08 kB). Headless Chrome, temporary profile: Phase 3, 4 and 5 checks and the review fixes pass; axe scan of the new screens; dark and light; 320 px; no page errors. `npm run bench` (before the fixes): 100 x 20 save 166 ms, 3.6 MB; 1000 x 20 save 2.1 s, 43 MB.
**Pending / notes:** not tried with a screen reader, nor in the `.exe`. Minors after the user's decisions: (1) browsing scenes in a second tab stops autosave in the tab being edited, with the usual alert: kept, it avoids write conflicts; (2) at 320 px the scene caption cuts off the position and the slider is about 70 px: left for now; (3) saving an unchanged status added an empty undo step: fixed (`isSameStatusDef`, test first); (4) saving a file does not skip a relation to a missing character: left, no path to one remains (see the stress tests).

### Deep review and final stress tests — 2026-12-22

Asked for by the user. All documents and plans read and compared with the code: stale status lines fixed here, in `CLAUDE.md`, the two older design docs and the accessibility audit; the three closed plans say their step boxes were never ticked. The source spec is left as written (later designs override it).

One gap against the timeline design found and fixed, test first: saving a long timeline froze the page without the loading screen (500 characters x 150 scenes: 1.5 s), because only the number of characters was counted.

**Final results** (`npm test` -> 29 files, 405 tests passed; `npm run build` OK, 100.34 kB; Phase 3, 4 and 5 browser checks and the upgrade from the previous database pass; temporary profiles only):
- `npm run bench` and `npm run bench:browser`, all profiles (dense 200-1000, sparse 1000-5000, campaigns of 150 scenes): no failures or page errors; times as recorded before or better.
- Random model test: 600 runs, 7,637 undos (including deleting the shown scene), 14,218 autosaves reloaded and compared: no difference, no relation or status left for a missing character.
- Built page with 150 scenes, 100 / 300 / 1000 characters x 20 relations: switching scenes 17-52 ms median (112 ms worst, one first draw of a matrix), edit, undo, duplicate, delete and undo under 50 ms; save 0.3 / 0.8 / 2.9 s (the file reloads with all scenes); restore from autosave 0.3 / 0.7 / 2.0 s.

**Known limits** (beyond the ordinary campaign of the design, about 100 characters and 150 scenes): the first autosave after loading a whole campaign pauses the window once without a loading screen (500 x 150: 1.2 s; 1000 x 150: 2.5 s); restoring 1000 x 150 at startup blocks for 1.7 s. Dense 1000 characters: about 0.7 s per edit, as before.

## Maps, Phase 1: Model, file format v3, storage, measurement — 2026-12-22 — approved by user: yes (2026-12-22)

**Built:** `src/map/geometry.js` (shapes, containment, zone cells), `src/model/maps.js` (maps, layers, places), `src/model/placement.js` (characters and groups), `src/model/fileMaps.js` (maps in the file), `src/model/{timeline,role,journal,store,fileFormat,storage}.js`, `bench/{generate,bench}.js`; tests `geometry`, `maps`, `placement`, `fileMaps`, `storageMaps`. No screen yet.
**How:** each scene has `maps`, `spots` and `groups`, never mutated, only replaced. File format version 3; database version 3 adds `contents` and `images`, each written once. The upgrade from version 2 only creates the two stores.
**Public interfaces:** as in the plan, plus `placeCells(places, place)` (the cells a zone can fill), `withoutCharacter` and `unplaceWhere` in `timeline.js`.
**Checks:** `npm test` -> 34 files, 447 tests passed; `npm run build` OK (107.60 kB). Independent review of the phase: no critical issues, 5 important ones, all fixed test first (a drop could land in a nested place or a pin; a hostile file could stop the autosave or produce a file that did not reopen; a thin shape could freeze the page; positions could exceed what the file accepts). Its random test found undo, scene isolation, autosave and the upgrade from databases 1 and 2 correct.
**Measurements** (100 characters, 150 scenes, 3 maps of 3 layers, one background per layer; file and save in Node, the rest in headless Chrome with a temporary profile):

| | no images | 9 x 2 MB | 9 x 10 MB |
| --- | --- | --- | --- |
| `.json` file | 1.5 MB | 25.5 MB | 121.5 MB |
| Prepare the file | 17 ms | 94 ms | 360 ms |
| Load the file | 0.1 s | 0.2 s | 0.5 s |
| First autosave | 35 ms | 70 ms | 161 ms |
| Autosave after a small change | 7 ms | 8 ms | 7 ms |
| Restore at startup | 0.1 s | 0.1 s | 0.2 s |

Switching scenes was measured without maps on screen (there is no screen yet).

**Pending / notes:**
- By calculation, not tested: a list whose backgrounds add up to about 380 MB (some 20 images of 20 MB) could not be saved to a file (the browser's text size limit). The autosave is not affected.
- Task 8 must check type and size before `addImage`; Task 14 must unplace those on a layer that `setContent` removes, or the saved file is refused.
- A zone with no cell of its own (very small) takes free positions and never shows a counter (Task 10).
- Deferred minors: nearly flat polygons are accepted (Task 9); members taken out of a group stack on one point (Task 13); edits that change nothing add an undo step; an invalid color in `updatePlace` turns gray; hostile files with huge point lists give a generic error, and ids such as `constructor` are accepted; one missing stored image makes the autosave unreadable (a copy is kept).

## Maps, Phase 2: "Mapas" tab, maps, layers, backgrounds — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/model/boardView.js`, `src/ui/{places,layers,imageImport}.js`, tabs "Relaciones" / "Mapas" in `index.html` and `src/main.js`, `src/styles.css`; `activeLayerOf` and the background budget in `src/model/maps.js`; WebP accepted in `src/model/fileMaps.js`; tests `boardView`, `imageImport`.
**How:** maps are created, renamed and deleted from the tab; "Capas" shows the layers from top to bottom (show, fade, hide, active, add, rename, move, delete, set or remove the background). Changed with the user after Phase 1: a background is stored as PNG or WebP (0.9), whichever is smaller, and those in use by a list add up to at most 300 MB.
**Checks:** `npm test` -> 36 files, 456 tests passed; `npm run build` OK (121 kB). Headless Chrome, temporary profile: create, rename, delete, undo, both tabs, 320 px; a JPEG and a truncated PNG are refused with a message; no page errors. With synthetic 2048 px images: flat map 0.26 MB PNG -> 0.05 MB stored; textured 5.33 MB -> 1.88 MB (both as text in the file).
**Pending / notes:** not tried with a real map image, nor in the `.exe`; search and "Localizar" still work on the relation map only and bring its tab forward (Task 11); "Exportar PNG" still exports the relation map on both tabs (Task 17); places drawn from a loaded file show, but cannot be created until Phase 3.

## Maps, Phase 3: places — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/ui/placeTools.js`, `src/ui/placeList.js`; `moveShape`, `handles`, `resizeShape`, `parentOf` in `src/map/geometry.js`; second toolbar and status line in `src/ui/places.js`.
**How:** "Polígono", "Rectángulo", "Círculo" and "Chincheta" draw on the active layer and ask name and color; a selected place is moved and reshaped by mouse or keyboard; "Lugares" lists them with the place they are in. Polygons practically flat are now refused (deferred minor of Phase 1).
**Checks:** `npm test` -> 36 files, 461 tests passed; `npm run build` OK. Headless Chrome: see `testing.md`. Found and fixed there: the first place on an empty map moved the view, and on a phone the two toolbars left the map 160 px high (now 385 px at 360x700; only the maps tab grows).
**Pending / notes:** only the selected place is dragged, so panning over a large zone never moves it; touch not tried on a real device.

## Maps, Phase 4: characters, search, locate — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** characters and zone counters in `src/model/boardView.js`, `matchSequence`; `placeInto` in `src/model/placement.js`; `src/ui/characterDialogs.js`; drag from the list, "Poner en…", "Quitar del mapa" and "Ubicación" in `src/ui/characters.js`; drawing, dragging, search and "Localizar" in `src/ui/places.js`; `src/main.js` acts on the tab on screen.
**How:** a character is dragged from the list to the active layer or put with "Poner en…" (map, layer, place); a zone without room shows "Sala (5)", which opens its list; "Ocultar personajes" is per map and independent of the list checkboxes. On "Mapas", search dims the rest, Enter walks the matches across maps and "Localizar" shows the map, layer and character; on "Relaciones" nothing changes. The context menu now moves with the arrow keys.
**Checks:** `npm test` -> 36 files, 467 tests passed; `npm run build` OK (145 kB). Headless Chrome: see `testing.md`.
**Pending / notes:** by touch only the color dot of a row drags; characters on a pin stack on one point; relations and groups are Phase 5.

## Maps, Phase 5: relations and groups — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `boardEdges` and groups in `src/model/boardView.js`; `src/model/edges.js` (line pairing moved out of `src/ui/map.js`, same behavior); `src/ui/groups.js`; relation bar, lines and group circles in `src/ui/places.js`; "Mover grupo…" in `src/ui/characterDialogs.js`; `pointIn` and spacing in `src/model/placement.js`.
**How:** no lines by default; a click on a character offers "Ver relaciones" and "Iniciar grupo"; "Ver todas las relaciones" and "Mostrar siempre sus relaciones" are saved with the list. A group is a circle with name and count: drop a character on it to add it, drag it to move everyone, press it to see, take out, add or move. On the maps tab the list's right-click menu offers the same. Grouped and counted characters have no lines.
**Checks:** `npm test` -> 36 files, 472 tests passed; `npm run build` OK (152 kB). Headless Chrome: see `testing.md`.
**Pending / notes:** at approval the user asked to rename groups: added as "Renombrar" in the group dialog. On a 768 px high screen the three bars leave the map about 280 px.

## Maps, Phase 6: apply to the following scenes — 2026-12-23 — approved by user: yes (2026-12-23, after their checks)

**Built:** `src/model/apply.js` (`planApply`, `planPlaceDeletion`, `applyChanges`, `decide`), `src/ui/applyDialog.js`; buttons in the third bar of the maps tab (map and selected place) and in "Capas" (each layer); deleting a place offers the later scenes too.
**How:** only the scenes after the one on screen; what is missing is added without asking; a different, deleted or extra element is asked about, one at a time, with "Hacer lo mismo con las demás" for that kind; "Cancelar" changes nothing; one apply is one undo step; characters never move.
**Calls made:** the order of layers is not propagated (a missing layer goes above the one below it in the source); accepting only deletions never leaves a map without layers.
**Checks:** `npm test` -> 37 files, 486 tests passed; `npm run build` OK (158 kB). Headless Chrome: see `testing.md`.
**Pending / notes:** a failure while starting is swallowed by `main().catch` and leaves an empty page with nothing in the console (existing behavior, not changed).

## Maps, Phase 7: changes, export, example, docs — 2026-12-23 — approved by user: yes (2026-12-23, after their checks)

**Built:** `moved` in `src/model/changes.js` and the "Mapas físicos" view of "Ver cambios"; `exportArea` in `src/model/boardView.js` and "Exportar PNG" on the maps tab; a map in the example; a ninth tutorial step "Mapas"; README.
**How:** dashed rings mark who moved or changed status, on the group or counter when inside one; the export holds the visible layers, places, characters and the lines the view asks for.
**Final review (independent, Opus; a first try on Fable stopped for lack of usage credits):** nothing critical. Fixed, each with a failing check first: "the rest" no longer answers for a change that leaves characters unplaced; a held arrow is one undo step (it could push out the whole history); "Poner en…" lands inside a narrow place; the name field keeps the focus after drawing a pin or polygon; deleting a map says how many characters are left unplaced; a huge polygon from a file no longer breaks drawing; a drag interrupted by Ctrl+Z is dropped instead of reaching another scene. Also four accessible names that did not contain their visible text.
**Minor findings, fixed afterwards at the user's request:** "Ver todas las relaciones" after deleting the selected character; the message for a too small shape drawn by keyboard; the counter of a full zone with a group; drawing on a hidden layer; a message when applying only adds. Also the ones deferred in Phase 1: map edits that change nothing add no undo step; an invalid color keeps the old one; ids such as `constructor` in a file are refused; a stored background that has gone missing no longer makes the whole autosave unreadable (the list loads without it and says so).
**Checks:** `npm test` -> 37 files, 500 tests passed; `npm run build` OK (163 kB); benchmarks and headless Chrome: see `testing.md`.

## Audit of code and documents — 2026-12-23

**Asked by the user:** check the stable code for inconsistencies, against the documents, and that the documents are current (independent reviewer, Opus). Nothing critical.
**Fixed (no approved behavior changes):** the loading screen shows over the "Capas" dialog; the PNG of a map holds long place and counter names; the focus stays in the page after "Borrar personaje", "Quitar" and "Borrar lugar"; every "Capas" button names its layer; the question about deleting later has its own title; the maps tab redraws when the screen's pixel ratio changes; the tutorial says the list checkbox is for the relation map; stale comments; documents brought up to date.
**Note:** commits of Phases 6 and 7 and of these fixes are on branch `maps` before approval, so that each step can be checked and undone; nothing of them is pushed.
**Then approved by the user and changed:** "Ajustar" on a map counts characters, groups and counters; saving a matrix cell unchanged adds no undo step; the CSV export keeps repeated properties (one column each); the arrows pan a map when nothing is selected; group circles and zone counters say how many are hidden ("Guardias (2, 1 oculto)"); on a Windows shutdown the `.exe` shows a warning when there are changes not saved to a file, without asking or holding the shutdown back (the page tells it; the user's choice); Opciones says "Relaciones" and "Mapas" like the tabs; every "Borrar" button is red.
**`.exe` rebuilt on 2026-12-23 at the user's request** (includes maps; not run). **Not tried:** a real Windows shutdown with it.

## Fog, Phase 1: model, file v4, autosave, measurement — 2026-12-23 — approved by user: yes (2026-12-23, including that only revealed areas spread)

**Built:** `src/model/fog.js` (fog per layer and scene, apply to later scenes), `src/model/fileFog.js`, `src/ui/fogPaint.js` (painting and its cache), `setSecret` / `isSecret` in `src/model/placement.js`; `src/model/{timeline,journal,maps,role,fileFormat,fileMaps,storage}.js`, `bench/{generate,bench}.js`; tests `fog`, `fileFog`, `storageFog`. No screen yet.
**How:** fog is the list of what was done; file format version 4 writes each action once; database version 4 adds `fogs` and `strokes`. A build from before cannot open either.
**Changed from the plan:** applying appends the reveals made here instead of nesting the whole fog (nesting doubled when applied scene after scene); only what was actively revealed spreads, never what was simply not covered; stroke points are rounded to whole map units; the painted fog is cached because repainting while panning missed 16 ms.
**Checks:** `npm test` -> 40 files, 538 tests passed; `npm run build` OK (169 kB). Headless Chrome, temporary profile: an autosave written by the `maps` build opens, saves and reloads in this one.
**Measurements** (100 characters, 150 scenes, 3 maps of 3 layers, 1000 strokes of 30 points per layer: a heavy case):

| | |
| --- | --- |
| `.json` file (1.5 MB without fog) | 7.6 MB; prepared in 139 ms, loaded in 123 ms (Node) |
| First autosave / after one stroke / restore | 1.0 s / 48 ms / 0.45 s (Chrome) |
| Switch scene (model) | under 1 ms |
| Fog of one layer, 1000 strokes, 1366 x 768 | first paint 27-36 ms; panning 2-10 ms a frame; one more stroke 1-10 ms |
| Same, 5000 strokes | first paint 170-340 ms; panning about 6 ms a frame |

**Pending / notes:** zooming repaints (27-36 ms at 1000 strokes); switching scenes with fog on screen is measured in Phase 2.

## Fog, Phase 2: fog on the master's screen — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/ui/fogTools.js` (the fog bar), `fogShape` in `src/model/fog.js`, fog drawn in `src/ui/places.js`, a fog color per theme.
**How:** "Niebla" swaps the place and relation bars for the fog bar: "Destapar" / "Cubrir", "Mover", "Pincel", "Rectángulo", "Polígono", "Lugar", brush size, "Cubrir todo", "Destapar todo" and the two apply buttons. The master sees the fog as a shade; characters are not dragged while the bar is up. "Exportar PNG" has no fog.
**Differs from the plan:** a "Mover" tool was added, or there would be no way to drag the map with a tool on; the "Niebla" button sits in the tools bar, because in the top one it pushed the toolbar to a second line; the apply buttons read "Aplicar niebla de la capa" / "del mapa".
**Checks:** `npm test` -> 40 files, 541 tests passed; `npm run build` OK (179 kB). Headless Chrome: see `testing.md`.
**Pending / notes:** not tried by touch or with a screen reader; no player view yet (Phase 3).

## Fog, Phase 3: hidden marks and player view — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** "Oculto para jugadores" on places (name dialog), characters and each status they have (editor), faded on the master's map; the players' board in `src/model/boardView.js`; `store.restrictUndo`; `src/ui/playerView.js` (the player bar) and the view itself in `src/ui/places.js`.
**How:** "Vista de jugadores", next to "Niebla", leaves the map, the player bar and the fog tools, with opaque fog. Undo there reaches only what was done in the view. "Salir" or Esc leaves.
**Notes:** with a fog tool on, the first Esc goes back to "Mover" and the next one leaves. The marks belong to the scene: marking a character does not mark it in the others. The view hides the app, not the window: the browser's address bar and tabs are still there.
**Fixed during the checks:** the player bar was not on screen; "Vista de jugadores" wrapped the relation bar and moved the map; focus was lost when "Deshacer" disabled itself; the view had no heading.
**Checks:** `npm test` -> 41 files, 552 tests passed; `npm run build` OK (185 kB). Headless Chrome: see `testing.md`.
**Pending / notes:** not tried by touch, with a screen reader or on a second screen; README, tutorial and the independent review are Phase 4.

## Fog, Phase 4: docs and final review — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** fog and player view in the README and the tutorial; an independent review of the whole `fog` branch (Opus subagent).
**Review:** nothing Critical, no data loss found. Fixed, each seen failing first: a repeated Enter on "◀", "▶" or "Deshacer" left the player view (focus jumped to "Salir"); Esc with the focus off the map left it with a shape or tool active; a self-crossing fog polygon showed characters on top of it; a shaky brush click painted nothing but counted as revealed.
**Also fixed:** "Vista de jugadores" wrapped the tools bar and moved the map when a place was selected; it now floats over the top right of the map.
**Left for the user to decide (unchanged, not decided at approval):**
- Hiding and showing an "Atenuada" layer from the player bar leaves it "Visible".
- A deleted layer brought back with "Aplicar mapa a las siguientes" keeps its old fog until the list is saved and reloaded, then returns uncovered.
- "Exportar PNG" draws what is hidden from players faded, as the master's screen does; the design says it exports "as today".
**Checks:** `npm test` -> 41 files, 554 tests passed; `npm run build` OK (185 kB); `npm run bench` and `npm run bench:browser` finished without errors; see `testing.md`.
**Pending / notes:** not tried by touch, with a screen reader, on a second screen or as `.exe`.

## Fog, decisions on the open points — 2026-12-23

**Done:** the player bar gives a layer back its "Atenuada"; the fog of a deleted layer is saved with its scene (`src/model/fileFog.js`).
**Open at that moment (closed below):** "Exportar PNG". The user asked for it to be exactly as the view is configured; today it differs only in leaving out the fog and the "Ver relaciones" lines (and it covers the whole map, in light colors). Waiting for the answer about the fog.
**Checks:** `npm test` -> 41 files, 555 tests passed; `npm run build` OK; headless Chrome: a faded layer stays faded after hiding and showing it in the player view.


**Closed (user, 2026-12-23):** "Exportar PNG" stays as it is; a screenshot is enough. Deleting a whole map still drops its fog, left as is for now.

## Drawing, Phase 1: model, file v5, autosave, painting, measurement — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/model/drawing.js` (marks and background color of a layer), `src/model/fileDrawing.js`, `src/ui/drawPaint.js`; `putLayer` in `src/model/maps.js`; `src/model/{fileMaps,fileFormat,storage}.js`, `src/ui/fogPaint.js` (the cache takes a painter), `bench/{generate,bench}.js`; tests `drawing`, `fileDrawing`, `storageDrawing`. No screen yet.
**How:** a drawing lives in its layer, so scenes, apply, deletion and undo already carry it. The eraser cuts the marks it meets, so its gaps move with them. File format version 5; database version 5 adds `drawings` and `marks`. A build from before cannot open either.
**Note:** the model and its tests were written together, not test first; seven rules were then broken on purpose and every break was caught. The file and the autosave were test first.
**Checks:** `npm test` -> 44 files, 574 tests passed; `npm run build` OK (189 kB). Headless Chrome, temporary profile: an autosave written by the `fog` build opens, saves and reloads in this one.
**Measurements** (100 characters, 150 scenes, 3 maps of 3 layers, 1000 marks per layer, one in ten partly erased):

| | |
| --- | --- |
| `.json` file | 9.4 MB; prepared in 165 ms, loaded in 139 ms (Node) |
| First autosave / after one stroke / restore | 1.1 s / 53 ms / 0.46 s (Chrome) |
| One layer, 1366 x 768 | first paint 46 ms; panning about 9 ms a frame (one frame of 20 ms); one more mark 10 ms |
| One layer of 5000 marks | first paint 74-240 ms; panning about 10 ms a frame |
| Changing scene with 3 drawn layers on screen | 30 ms close up, 65 ms (76 ms worst) with the whole map |

**Checked afterwards at the user's question:** pixels of what is painted (eraser gap, shapes, dot, moving, zoom, painting only the new marks). Found and fixed, test first: the width of a text was guessed, so the eraser and picking missed the end of a wide one; the painter now measures it (575 tests).
**Pending / notes:** nothing can be drawn yet (Phase 2). Measured in headless Chrome; the `.exe` and touch were not tried.

## Drawing, Phase 2: drawing mode, player view, export — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/ui/drawTools.js` ("Dibujar": Mover, Pincel, Línea, Rectángulo, Círculo, Polígono, Goma, color, width, fill, background or "Sin fondo", layer, "Listo"); `markFrom` in `src/model/drawing.js`; `src/ui/places.js` (`mode` instead of `fogOn`; drawings on screen and in the PNG), `src/model/boardView.js`, `src/main.js`, `src/styles.css`.
**Checks:** `npm test` -> 44 files, 583 tests passed; `npm run build` OK (202 kB). Headless Chrome, temporary profile: every tool by mouse and keyboard, eraser, background, undo, Esc and "Listo", tab switch, faded and hidden layer, a press over a character, player view under fog, PNG; earlier map and fog checks.
**Note:** the change in `boardView.js` was written before its tests; they were then seen failing against the previous file.
**Seen, not changed (for the user to decide):** (1) with a place selected, the place bar now takes a second row at 1366 px and the map moves down about 50 px; one earlier check clicked a fixed point and needed it moved. (2) Since before this delivery: at 1366 px wide and under about 450 px high the map has no height, in places, fog and drawing alike.
**Not tried:** the `.exe`, touch, a real screen.

## Drawing, Phase 3: select, text, grid — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** in `src/ui/drawTools.js`: "Seleccionar" (drag or arrows to move, "Borrar" or Supr to delete), "Texto" (16 / 28 / 48 in the width chooser), "Cuadrícula" (every 50 map units, while drawing only, not drawn when its lines would be closer than 6 px); `moveMark` returns the new id; `src/ui/places.js`.
**Checks:** `npm test` -> 44 files, 584 tests passed; `npm run build` OK (205 kB). Headless Chrome, temporary profile: picking (not on an erased part), moving and deleting by mouse and keyboard, one undo per move, text placed, blank, cancelled and too long, grid absent from PNG and player view.
**Note:** the screen part has no unit tests; only the returned id was test first.
**Not tried:** the `.exe`, touch, a real screen.

## Pending: looks, for a future update (user, 2026-12-23)

1. With a place selected, the place bar takes a second row at 1366 px wide and the map moves down about 50 px.
2. At 1366 px wide and under about 450 px high the map has no height (older than the drawing tools).

## Pending: minor faults, not fixed (audit and reviews, 2026-12-23)

Reported by the reviewers and not rechecked by Claude unless said:

1. Fog applied to other scenes can make the file very large with hundreds of strokes.
2. A background image that cannot be decoded gives no warning and breaks "Exportar PNG".
3. Entering the same name again adds an empty undo step.
4. A small new map opens zoomed out, without names.
5. A very long eraser scribble over 1000 marks takes up to 0.8 s on release (measured).

From the missions review (2026-12-23):

6. Very long words overflow the mission dialogs, as in "Lugares".
7. A hand-edited file can hold a non-number "al menos", or participants on a pending mission.
8. The focus goes to the page after deleting the last mission in a list with no maps.
9. Mission marks cost about 2 ms a frame at 2000 characters, even without missions.

## Drawing, Phase 4: drawings in "Aplicar" — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/model/apply.js` (one change per layer drawing: added unasked, asked if different, cleared or only there), `src/ui/applyDialog.js` (its sentence); tests in `tests/apply.test.js` (seen failing first).
**Call, confirmed by the user:** "Hacer lo mismo con las demás" said of places or layers does not decide about drawings, nor the other way round. Removing a drawing by applying leaves it cleared, so a later apply asks before drawing there again.
**Checks:** `npm test` -> 44 files, 592 tests passed; `npm run build` OK (206 kB). Headless Chrome, temporary profile, 30 scenes: added unasked, the question, keep, overwrite, one undo, the layer button with "the rest"; switching scene 35 ms.
**Not tried:** the `.exe`, a real screen. What the user has not tried is listed in [pending-checks.md](pending-checks.md).

## Drawing, Phase 5: example, tutorial, README, final review — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** walls and the label «Entrada» on the example map (`src/ui/example.js`), a "Dibujar" paragraph in the tutorial, the README line.
**Review:** one independent reviewer (Opus) read the whole branch: no critical findings. Fixed, each seen failing first or checked in the browser: (1) a brush stroke of more than 2000 pointer moves was lost on release; (2) the eraser did nothing when its centre was on an erased part; (3) white could not be picked as the first background: pressing "Sin fondo" off now gives the color in the swatch; (4) a selected mark could be deleted on a hidden layer; (5) the middle of a filled self-crossing shape could not be picked or erased; (6) an eraser path past the coordinate limit made a file that would not open; (7) a background color written as a list in a file was accepted.
**Deferred:** a very long scribble of the eraser over a layer of 1000 marks takes up to 0.8 s on release (5000 marks: 3.7 s); short erases take under 10 ms.
**Checks:** `npm test` -> 44 files, 598 tests passed; `npm run build` OK; `npm run bench` and `npm run bench:browser`, no errors; axe on the drawing bar in both themes, no violations; earlier browser checks rerun (three scripts of mine adjusted to the new example), no page errors.
**Not tried:** the `.exe`, touch, a screen reader, a real screen: [pending-checks.md](pending-checks.md).

## Missions, Phase 1: model and file — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/model/missions.js` (missions, requirements, who is there, close and reopen), `src/model/fileMissions.js`; `src/model/{fileFormat,fileMaps,journal,timeline}.js`; tests `missions`, `fileMissions`, one autosave case in `storageMaps`. No screen yet.
**How:** `role.missions` is of the whole list, replaced and never mutated. File format version 6 (`misiones`); a build from before cannot open it. The autosave needed no change: the missions travel in the role record.
**Public interfaces:** as in the plan.
**Checks:** `npm test` -> 47 files, 666 tests passed; `npm run build` OK (209 kB); `npm run test:browser` 18/18 groups.
**Pending / notes:** nothing to try by hand yet. The second reviewer comes at the end of Phase 3.

## Missions, Phase 2: screen — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/ui/missions.js` (list, form, card); "Misiones" button floating beside "Vista de jugadores" and the "❗" mark in `src/ui/places.js`; "Nueva misión" in `src/ui/placeList.js`; `missionMarks` in `src/model/boardView.js`; styles; a browser group in `e2e/run.js`.
**How:** the card opens after creating or editing a mission. The mark keeps its size at any zoom and is drawn only with the place tools. Undo is blocked while a dialog is open, as everywhere in the app (the plan expected the card to close on Ctrl+Z).
**Checks:** `npm test` -> 47 files, 668 tests; `npm run test:browser` 19/19 groups; screenshots of form, card and map at 1366 x 768 (dark).
**Pending / notes:** not tried by touch, with a screen reader, in light theme or as `.exe`. Example, tutorial, README and the second reviewer are Phase 3.

## Missions, Phase 3: example, help, final review — 2026-12-23 — approved by user: yes (2026-12-24)

**Built:** a mission in the example (`src/ui/example.js`), a tutorial line, a README line, mission edits in the random campaigns.
**Review:** one independent reviewer (Opus) read the whole branch: nothing critical, two important, both fixed and seen failing first: (1) the "❗" took the mouse from the place's corner handle and from a character on a pin; it now stands off the corner (`markCentre`); (2) a renamed and then removed place or map showed its old name; `store.commit` now keeps the latest names.
**How:** the random campaigns' fog-apply edit now reveals before applying and counts only when a later scene changed; it happened too rarely to be sure of.
**Checks:** `npm test` -> 47 files, 678 tests; `npm run build` OK; `npm run test:browser` 19/19; `RANDOM_SCALE=50` on the random campaigns (before the fixes) and 20 (after), no failure.
**Pending (minor, not fixed; the first one was fixed the next day, see the next entry):** a note typed on a pending card is lost on "Cerrar" or Esc; very long words overflow the mission dialogs, as in "Lugares"; a hand-edited file can hold a non-number "al menos"; focus goes to the page after deleting the last mission in a list with no maps; marks cost about 2 ms a frame at 2000 characters even without missions.

## Missions: note kept on closing — 2026-12-24 — approved by user: yes (2026-12-24)

**Asked by the user** after trying missions (everything checked and approved, merged by PR #2): the note must be saved whether or not an outcome is recorded.
**Built:** on branch `mission-note`, merged into `master` and pushed the same day: closing a pending card ("Cerrar" or Esc) keeps the note, as one undo step (`setMissionNote`). Text typed and not yet closed is lost if the whole app is closed with the card open.
**Checks:** `npm test` 47 files, 680 tests; `npm run test:browser` 19/19; random campaigns 20 times longer, no failure. The `.exe` was rebuilt with it; tried by the user (2026-12-24).

## Vite update — 2026-12-24 — approved by user: yes (2026-12-24)

**Asked by the user.** On branch `vite-update`: Vite 8.4.4 to the latest, 8.4.6.
**Checks:** `npm test` 47 files, 680 tests; `npm run test:browser` 19/19; `npm audit` no vulnerabilities; the `.exe` rebuilt with it (not run).
