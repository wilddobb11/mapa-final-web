# Friends Implementation Plan

**Closed plan.** The step boxes below were not ticked while working; the phase table and `docs/progress.md` are the record of what was done. Later work may have changed what this plan describes.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local relationship-map app: edit a character adjacency matrix per role, see it as a force-directed node map, save/load JSON, import characters from CSV, export PNG. Single `index.html` that opens by double click.

**Architecture:** Plain-JS modules split into a pure logic layer (`src/model`, `src/layout`, `src/map/viewport.js`), which is unit-tested, and a thin DOM layer (`src/ui`). A small store holds all roles and notifies the UI. Vite + `vite-plugin-singlefile` builds everything into one HTML file.

**Tech Stack:** Vite, Vitest (dev only), vanilla JavaScript (ES modules), Canvas 2D. No runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-15-friends-design.md` (decisions) and `Mapa de relaciones especificación del proyecto.md` (12 criteria, file format, force algorithm, UI details).

## Documents (read in this order)

| Document | Purpose |
| --- | --- |
| `CLAUDE.md` | Working rules and project summary |
| `docs/progress.md` | Log of what was done after each phase and how (what is already built) |
| `docs/superpowers/specs/2026-12-15-friends-design.md` | Approved decisions (what and why) |
| `Mapa de relaciones especificación del proyecto.md` | Source spec: 12 criteria, file format, force algorithm, UI details |
| This plan | Phases, tasks, tests and checks (how) |

## Phase status

Update this table when a phase is approved by the user.

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Scaffold | ✔ approved by the user |
| 1 | Data model and JSON files | ✔ approved by the user |
| 2 | CSV import | ✔ approved by the user |
| 3 | Map layout | ✔ approved by the user |
| 4 | Roles, characters and matrix UI | ✔ |
| 5 | Map | ✔ |
| 6 | Files and autosave | ✔ |
| 7 | Tutorial, example and delivery | ✔ |
| 8 | Windows executable | ✔ |

Status values: ☐ pending, ◐ in progress, ✔ approved by the user.

## Execution protocol

Execution method chosen by the user: **subagent-driven** (a fresh subagent implements each task, a fresh reviewer checks it before the next one).

Every phase follows the same cycle, with no exceptions:

1. Mark the phase ◐ in the status table.
2. Run its tasks in order with the subagent workflow (implement, then review, then next task).
3. Run the automated lines of the **Phase gate** and tick them only with real output in hand.
4. Append a log entry to `docs/progress.md` (template in that file).
5. **Stop.** Report to the user in Spanish: what was built, which gate lines passed, which manual lines the user must check, and where the log entry is. Do not start the next phase.
6. Continue only after the user approves. Then mark the phase ✔ and commit (the user's approval of the gate is the approval to commit).

If a task conflicts with the plan or the spec, stop and raise it before going on.

Each phase section below has the same shape: **Goal**, **Tasks** (with Files, Interfaces, Steps), **Phase gate**.

## Global Constraints

- Latest stable versions of all dev tools; zero runtime dependencies.
- Built output is one `dist/index.html` that works from `file://` (no external script or stylesheet references).
- Max 300 characters per role. Matrix values are integers −10..10; 0 = no relation; negative = rejection; diagonal not editable.
- File format `matriz-relaciones`, version 1, fields `personajes`, `matriz`, `tipos`, `posiciones` exactly as in the source spec.
- Roles are fully independent; all nodes are equal (color only); relation types are free text with no color.
- Force layout: k = 130, 600 iterations with cooling (max step 1.5k → ~0), repulsion k²/d, attraction w·d²/k·1.2, negative-weight extra repulsion |w|·k²/d·2.5, gravity 0.08·position, fixed seed, only visible characters.
- All user-visible text in Spanish. Code, identifiers, comments, commit messages and docs in English.
- Never add features beyond the spec; ask first. Keep README simple. Do not commit until the user confirms the phase gate.
- PC first (≥ 900 px). Use pointer events and avoid mouse-only assumptions so the phone layout can follow later.

## Review Focus

Inputs the spec implies but does not spell out, most likely to bite first:

1. CSV from Excel in a Spanish locale: semicolons, BOM, quoted fields, duplicate or blank names, empty file. Expect: imports what is valid, reports what was skipped, never crashes.
2. Loading a malformed or foreign JSON, or a matrix of the wrong size. Expect: clear Spanish message and existing data untouched.
3. Map with 0 or 1 visible characters, or all weights 0. Expect: no `NaN`, no crash, nodes simply placed.
4. Deleting a character that has relations, or is selected or hidden. Expect: relations and positions removed, matrix indices stay consistent.
5. Names with `<`, quotes or very long text; export filename with characters invalid on Windows. Expect: shown as plain text, filename sanitized.

## File Structure

```
index.html            vite entry (Spanish UI shell)
vite.config.js        vite + singlefile plugin + vitest config
package.json
README.md             short: how to run, build, test
src/main.js           bootstrap: store, load autosave, mount UI
src/styles.css
src/model/role.js     role + character + relation operations (pure)
src/model/fileFormat.js  serializeRole / parseRole (JSON <-> role)
src/model/csv.js      parseCsv / importCharactersFromCsv
src/model/history.js  undo stack (60 snapshots)
src/model/storage.js  localStorage autosave
src/model/store.js    all roles, active role, subscribe, commit
src/layout/force.js   buildLinks / computeLayout
src/map/viewport.js   zoomAt / panBy / fitView (pure math)
src/ui/topbar.js      role selector + actions
src/ui/characters.js  character list, editor, visibility checkboxes
src/ui/matrix.js      virtualized matrix + cell editor
src/ui/map.js         canvas drawing, selection, drag, pan/zoom
src/ui/exportPng.js   PNG export
src/ui/theme.js       light / dark theme (added after delivery)
src/ui/tutorial.js    7-step tutorial
src/ui/example.js     example role with 8 invented characters
tests/*.test.js       one per logic module
```

## Acceptance map (12 criteria → phases)

| # | Criterion | Phase |
| --- | --- | --- |
| 1 | Create a list → character list | 4 |
| 2 | Character name, color, properties | 4 |
| 3 | Character appears on both matrix axes | 4 |
| 4 | Click cell → value + relation type | 4 |
| 5 | Map with proximity from weights | 3 (logic), 5 (draw) |
| 6 | Click node → highlight + connections | 5 |
| 7 | Visible clustering | 3, 5 |
| 8 | Visibility checkbox filter | 4, 5 |
| 9 | Save file | 1 (logic), 6 (button) |
| 10 | Load file | 1 (logic), 6 (button) |
| 11 | Export PNG with chosen name | 5 |
| 12 | Zoom/navigate with mouse | 5 |

Extras in the spec: CSV import (2 logic, 6 button), undo (4), tutorial and example (7), autosave (6).

How checks work: each phase ends with a **Phase gate** checklist. Automated lines name the command and the expected output; manual lines are what must be seen in the browser. The phase is done only when every box is ticked and the user confirms.

---

## Phase 0: Scaffold

**Goal:** an empty app builds to one HTML file that opens from `file://`.

### Task 0: Project setup

**Files:** Create `package.json`, `vite.config.js`, `index.html`, `src/main.js`, `src/styles.css`, `README.md`, `.gitignore` (`node_modules`, `dist`).

**Interfaces:** Produces npm scripts `dev`, `build`, `test` (`vitest run`).

- [ ] **Step 1:** `npm init`, install latest `vite`, `vite-plugin-singlefile`, `vitest` as dev dependencies. Configure singlefile in `vite.config.js`.
- [ ] **Step 2:** `index.html` with Spanish title and a placeholder `<h1>Mapa de relaciones</h1>`, loaded through `src/main.js`.
- [ ] **Step 3:** Write `tests/smoke.test.js` asserting `1 + 1 === 2` so the test runner is proven.
- [ ] **Step 4:** Run `npm test` → 1 passed. Run `npm run build` → `dist/index.html` exists.

**Phase gate**
- [ ] `npm test` passes.
- [ ] `npm run build` succeeds and `dist/index.html` contains no `<script src=` or `<link rel="stylesheet"` pointing to a file.
- [ ] Double-clicking `dist/index.html` shows the heading, with no console errors.

---

## Phase 1: Data model and JSON files

**Goal:** a role with characters and relations can be built, saved to the spec's JSON and loaded back losslessly. Covers the logic of criteria 9 and 10.

### Task 1: Role operations

**Files:** Create `src/model/role.js`; Test `tests/role.test.js`.

**Interfaces:** Produces
- constants `MAX_CHARACTERS = 300`, `MIN_VALUE = -10`, `MAX_VALUE = 10`
- `class RoleError extends Error` (Spanish messages)
- `createRole(name: string): Role` where `Role = { id, name, characters: Character[], relations: Record<"idA|idB", {v:number, t:string}>, positions: Record<charId, [number, number]> }` and `Character = { id, name, color, visible, properties: {key, value}[] }`
- `addCharacter(role, {name, color?, properties?}): Character`
- `updateCharacter(role, id, patch): void`
- `removeCharacter(role, id): void`
- `setRelation(role, fromId, toId, {value, type}, mutual = false): void`
- `getRelation(role, fromId, toId): {v, t}` (`{v:0, t:""}` when none)

- [ ] **Step 1: Write failing tests.** `addCharacter` assigns unique ids and a default color; rejects empty or whitespace name and a duplicate name (case-insensitive) with `RoleError`; rejects the 301st character. `setRelation` stores `v`/`t`; `mutual = true` sets both directions, `false` sets only A→B; rejects non-integers, 11, −11, and `fromId === toId`; setting value 0 with empty type deletes the entry. `removeCharacter` deletes every relation and position involving that character.
- [ ] **Step 2:** `npx vitest run tests/role.test.js` → FAIL (module missing).
- [ ] **Step 3:** Implement the signatures above.
- [ ] **Step 4:** Same command → PASS.

### Task 2: File format

**Files:** Create `src/model/fileFormat.js`; Test `tests/fileFormat.test.js`.

**Interfaces:** Consumes Task 1. Produces
- `serializeRole(role): object` → `{formato:"matriz-relaciones", version:1, nombre, personajes, matriz, tipos, posiciones}` (diagonal `0` and `""`)
- `parseRole(data: unknown): Role` (new ids). Throws `FileFormatError` (Spanish message) for: not an object, wrong `formato`, unsupported `version`, `matriz` or `tipos` not n×n, non-integer or out-of-range value, more than 300 characters, missing `nombre` on a character.

- [ ] **Step 1: Write failing tests.** Round trip: build a role with 3 characters (one hidden, one with properties), serialize, parse, serialize again → deep-equal ignoring ids. The spec's example JSON (Ana, Beto, Caro) parses and yields `getRelation(Ana→Beto).v === 8`. `posiciones` missing → parse succeeds with empty positions. Each error case above throws `FileFormatError`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

**Phase gate**
- [ ] `npm test` shows role and fileFormat suites green.
- [ ] Parsing the exact JSON from the source spec works (covered by the test above).
- [ ] Review Focus 2 (malformed files) and 4 (delete cleans relations) have passing tests.

---

## Phase 2: CSV import

**Goal:** a character list in CSV becomes characters in a role.

### Task 3: CSV parsing and import

**Files:** Create `src/model/csv.js`; Test `tests/csv.test.js`.

**Interfaces:** Consumes `addCharacter`. Produces
- `parseCsv(text: string): string[][]` (detects `,` or `;`, strips BOM, handles quoted fields with separators, doubled quotes and line breaks, ignores blank lines)
- `importCharactersFromCsv(role, text): { added: number, skipped: {name: string, reason: string}[] }`. Throws `CsvError` (Spanish) if there is no `nombre` header or if the import would exceed 300 characters (then nothing is added).

- [ ] **Step 1: Write failing tests.** Semicolon file with BOM and accented names parses; a quoted field `"Ruiz, Ana"` stays one field. Import: `nombre,color,edad` creates characters with color (when valid hex) and a property `{key:"edad", value}`; empty cells produce no property; a name already in the role, a duplicate inside the file and a blank name appear in `skipped`; header-only file → `added: 0`; missing `nombre` column and 299+2 overflow throw `CsvError` without changing the role. Names containing `<b>` are stored verbatim.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

**Phase gate**
- [ ] `npm test` green, including Review Focus 1 and the 300 limit.
- [ ] A sample `personajes.csv` saved from Excel (semicolons) imports correctly in the test.

---

## Phase 3: Map layout

**Goal:** given a role, compute node positions where strongly related characters sit close and rejected or unrelated ones sit apart. Logic of criteria 5 and 7.

### Task 4: Links and force layout

**Files:** Create `src/layout/force.js`; Test `tests/force.test.js`.

**Interfaces:** Consumes `Role`. Produces
- `buildLinks(role): { nodes: {id}[], links: {a, b, w}[] }` for visible characters only; `w = (vAB + vBA) / 2` divided by the maximum |w| (0 when the maximum is 0); pairs with `w === 0` omitted
- `computeLayout(nodes, links, {seed = 1, iterations = 600, k = 130} = {}): Record<id, [x, y]>`, deterministic for a given seed, initial positions on a circle, forces and cooling exactly as listed in Global Constraints

- [ ] **Step 1: Write failing tests.** Mutual 8/8 gives larger `w` than one-way 8/0 (one-way counts half). Hidden characters are absent from nodes. All weights 0 and a single node produce finite coordinates (no `NaN`); zero nodes returns `{}`. Same seed → identical output; different seed → different. Clustering: two triangles of strong links (w 10) joined by one weak link (w 1): the mean distance inside each triangle is less than half the mean distance between the triangles. A negative link (−10) between A and B ends farther apart than an unrelated pair in the same graph. 300 nodes with 1,000 random links finish in under 10 s.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

**Phase gate**
- [ ] `npm test` green; clustering and negative-weight tests pass (criterion 7 logic).
- [ ] Review Focus 3 (0 or 1 visible, all zero) passes.
- [ ] The performance test passes on this machine.

---

## Phase 4: Roles, characters and matrix UI

**Goal:** the user can create roles, edit characters, fill the matrix and filter visibility. Criteria 1, 2, 3, 4, 8, plus undo.

### Task 5: Store, history, storage

**Files:** Create `src/model/history.js`, `src/model/store.js`; Test `tests/history.test.js`, `tests/store.test.js`.

**Interfaces:** Consumes `createRole`. Produces
- `createHistory(limit = 60): { record(snapshot), undo(): snapshot | null, canUndo(): boolean }` (`record` stores the state before a change; oldest dropped past the limit)
- `createStore(initial?): { getState(), activeRole(), addRole(name), renameRole(id, name), deleteRole(id), setActive(id), commit(fn: (role) => void), undo(), canUndo(), subscribe(listener): () => void }`; `commit` snapshots with `structuredClone`, runs `fn` on the active role, notifies subscribers. Deleting the last role creates a fresh empty one so there is always an active role.

- [ ] **Step 1: Write failing tests.** History keeps at most 60 snapshots; undo returns them newest first, then `null`. Store: `commit` notifies once; `undo` restores the previous role state; `deleteRole` of the active role activates another; deleting the last role leaves one empty role; unsubscribe stops notifications.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

### Task 6: Topbar and character panel

**Files:** Create `src/ui/topbar.js`, `src/ui/characters.js`; Modify `src/main.js`, `index.html`, `src/styles.css`.

**Interfaces:** Consumes the store. Produces `mountTopbar(el, store)` (role selector, Nueva, Renombrar, Borrar with confirmation, Deshacer) and `mountCharacters(el, store)` (list with visibility checkbox, add button, editor for name/color/properties, delete with confirmation). All text via `textContent`, never `innerHTML`, for user data. Ctrl+Z calls `store.undo()`.

- [ ] **Step 1:** Mount both and render from `store.subscribe`.
- [ ] **Step 2:** Errors from `RoleError` appear as a visible Spanish message, not an alert crash.
- [ ] **Step 3:** `npm run dev` and check the gate below.

### Task 7: Virtualized matrix

**Files:** Create `src/ui/matrix.js`, `src/map/viewport.js` (only `visibleRange` here); Test `tests/viewport.test.js`.

**Interfaces:** Produces `visibleRange(scroll: number, viewport: number, cell: number, total: number, overscan = 3): [start, end]` and `mountMatrix(el, store)`. Cells are colored by value (blue positive, red negative), diagonal blocked, hidden characters dimmed, headers sticky. Clicking a cell opens an editor with value (−10..10), type (text) and "Igual en ambos sentidos" checked by default.

- [ ] **Step 1: Write failing tests** for `visibleRange`: at scroll 0 returns `[0, n]` covering the viewport plus overscan; clamps to `[0, total]`; with `total = 300`, `cell = 32`, viewport 600 it returns far fewer than 300 columns.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `visibleRange` and the matrix. **Step 4:** Run → PASS.

**Phase gate**
- [ ] `npm test` green (history, store, viewport).
- [ ] Manual, criterion 1: create a role "A" and a role "B"; switching shows independent lists.
- [ ] Manual, criteria 2–3: add "Ana", set color and a property "Edad: 30"; she appears as a row and a column.
- [ ] Manual, criterion 4: click the Ana–Beto cell, enter 8 and "amigos"; with "igual en ambos sentidos" both cells show 8; unchecked, only one does.
- [ ] Manual, criterion 8: unchecking a character dims it in the matrix.
- [ ] Manual: a character named `<b>x</b>` is shown as plain text. Deleting a character with relations removes its row and column.
- [ ] Manual: Ctrl+Z undoes the last edit; with 300 characters the matrix scrolls smoothly.

---

## Phase 5: Map

**Goal:** generate and explore the node map, and export it. Criteria 5, 6, 7, 8 (visual), 11, 12.

### Task 8: Viewport math

**Files:** Modify `src/map/viewport.js`; Test `tests/viewport.test.js`.

**Interfaces:** Produces `zoomAt(view, cursor: [x, y], factor): view`, `panBy(view, dx, dy): view`, `fitView(positions, size: [w, h], margin = 60): view` where `view = { x, y, scale }`, `scale` clamped to 0.02..8 (lowered from 0.1 so that 300 characters fit).

- [ ] **Step 1: Write failing tests.** `zoomAt` keeps the world point under the cursor fixed; scale is clamped; `fitView` of empty positions returns scale 1 (no `NaN`) and of one node centers it; of several nodes fits them all inside the size.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

### Task 9: Map drawing and interaction

**Files:** Create `src/ui/map.js`; Modify `src/main.js`.

**Interfaces:** Consumes `buildLinks`, `computeLayout`, viewport functions. Produces `mountMap(el, store)` returning `{ generate(reseed?: boolean), exportCanvas(): HTMLCanvasElement }`. Buttons: Generar mapa, Reorganizar (new seed), +, −, Ajustar. Behavior: wheel zoom at cursor; drag background pans; drag node moves it and stores its position in `role.positions`; click node selects it (rest dimmed, its edges labeled "valor tipo", arrows when directions differ); click empty area deselects. Line width by |w|; negative = red dashed; node radius `16 + 3·√connections`; names below nodes, hidden at low zoom unless selected. Shows "Generando…" while computing. Hiding or showing a character does not re-layout until Generar mapa.

- [ ] **Step 1:** Implement drawing from `role` + saved positions (compute only if positions are missing).
- [ ] **Step 2:** Implement pointer events (no mouse-only APIs) and the buttons.
- [ ] **Step 3:** Check the gate below.

### Task 10: PNG export

**Files:** Create `src/ui/exportPng.js`.

**Interfaces:** Produces `sanitizeFileName(name: string): string` (removes `\ / : * ? " < > |`, trims, falls back to `mapa`) and `exportPng(canvas, suggestedName)` which asks for a name and downloads a PNG at 2× on a white background. Test `sanitizeFileName` in `tests/exportPng.test.js` (invalid characters removed, empty → `mapa`, extension not doubled).

- [ ] **Step 1:** Write failing test. **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

**Phase gate**
- [x] `npm test` green (viewport, exportPng).
- [x] Manual, criteria 5 and 7: load the example from Phase 7 or enter a few characters; after Generar mapa, strongly related characters are visibly grouped and a negative pair is apart.
- [x] Manual, criterion 6: clicking a node highlights it and shows value and type on its edges.
- [x] Manual, criterion 8: hide a character, press Generar mapa, it disappears; the matrix still lists it.
- [x] Manual, criterion 12: wheel zooms around the cursor; dragging pans; +, −, Ajustar work; 300 characters generate with the indicator and no frozen window. (The user tested 100 characters; 300 was checked by subagents in a headless browser.)
- [x] Manual, criterion 11: Exportar PNG asks for a name and downloads a readable white-background image; a name like `a:b?` is accepted and sanitized.
- [x] Manual: roles with 0 or 1 visible character generate without errors.

---

## Phase 6: Files and autosave

**Goal:** buttons for save, load, CSV import, autosave and unsaved-changes warning. Criteria 9 and 10 in the UI.

### Task 11: Storage and file buttons

**Files:** Create `src/model/storage.js`; Modify `src/ui/topbar.js`, `src/model/store.js`; Test `tests/storage.test.js`.

**Interfaces:** Consumes `serializeRole`, `parseRole`, `importCharactersFromCsv`. Produces `saveAll(roles, activeId): void`, `loadAll(): { roles: Role[], activeId } | null` (returns `null` on missing or corrupt data, never throws), `store.dirty` flag set by `commit`, cleared by saving the role to a file. Topbar buttons: **Guardar** (asks for a name, downloads `<name>.json`), **Cargar** (file input, adds the file as a new role), **Importar CSV** (into the active role, then shows a Spanish summary of added and skipped). A failed load or import shows its message and leaves all data unchanged. `beforeunload` warns when `dirty`.

- [ ] **Step 1: Write failing tests** (with an in-memory `localStorage` stub): save then load returns equal roles; corrupt JSON in storage returns `null`; storage unavailable (throws) does not crash.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement and wire the buttons. **Step 4:** Run → PASS.

**Phase gate**
- [x] `npm test` green.
- [x] Manual, criterion 9: Guardar downloads a `.json` that opens as the spec format (names, matrix, types).
- [x] Manual, criterion 10: reloading the page and pressing Cargar with that file restores characters, matrix, types, visibility and node positions.
- [x] Manual: loading a random non-JSON file or a JSON of another shape shows a Spanish error and changes nothing.
- [x] Manual: Importar CSV with an Excel semicolon file adds characters and reports skipped ones.
- [x] Manual: closing the tab after edits and reopening restores the roles from autosave; closing with unsaved edits shows the browser warning.

---

## Phase 7: Tutorial, example and delivery

**Goal:** first-run guidance, a ready example and a finished project.

### Task 12: Example role and tutorial

**Files:** Create `src/ui/example.js`, `src/ui/tutorial.js`; Modify `src/main.js`, `src/ui/topbar.js`; Test `tests/example.test.js`.

**Interfaces:** Produces `createExampleRole(): Role` (8 invented characters with relations, at least one negative and two clusters; passes `serializeRole` and `parseRole`) and `startTutorial(): void` (7 steps in Spanish, in this order: what an adjacency matrix is with the Ana/Beto/Caro example, creating a role, adding characters, filling the matrix, generating the map, exploring, saving/loading/exporting). Opens automatically on first run only (flag in `localStorage`), and from a **Tutorial** button. First run with no saved data creates the example role.

- [ ] **Step 1: Write failing test:** the example has 8 characters, round-trips through the file format, and `buildLinks` on it gives at least one negative link. **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

### Task 13: Documentation and project requirements

**Files:** Modify `README.md`, `CLAUDE.md`.

- [ ] **Step 1:** README (short): what it is, `npm install`, `npm run dev`, `npm test`, `npm run build` and opening `dist/index.html`.
- [ ] **Step 2:** Check that the "Project requirements" section of `CLAUDE.md` (already written) still matches the finished project; update `docs/progress.md` "Current state" to "complete".
- [ ] **Step 3:** Tick the "Cumplido" column in the spec's table for each criterion verified in the gates.

**Phase gate (final)**
- [x] `npm test` all green; `npm run build` succeeds.
- [x] Manual: `dist/index.html` opened by double click in a fresh browser profile shows the tutorial and the example role, and all 12 criteria pass.
- [x] Manual: every Review Focus item behaves as described.
- [x] README is short and accurate. No unrequested features were added.

---

## After delivery

A bug sweep and dark mode, both requested by the user. See `docs/progress.md`.

---

## Phase 8: Windows executable

**Goal:** a ready-to-use `.exe` for this PC (requested by the user on 2026-12-16). The app is expected to grow; each expansion gets its own phase.

**Approach:** a small C# WinForms host with WebView2 (both already installed: .NET 10 SDK, WebView2 runtime) that embeds `dist/index.html` and publishes one self-contained file. Rejected: Electron (no `window.prompt`, which the app uses), Tauri (needs the Rust and MSVC toolchains).

### Task 14: WebView2 host and `npm run build:exe`

**Files:** Create `desktop/`; Modify `package.json`, `.gitignore`, `README.md`.

- [x] Window titled "Mapa de relaciones"; page served from the embedded file under a fixed origin, so autosave survives moving the exe; data in `%LOCALAPPDATA%\friends`.
- [x] One instance at a time. Closing with unsaved changes asks for confirmation (Spanish).
- [x] Dialogs, file loading, JSON/PNG download and dark mode work as in the browser.
- [x] `npm run build:exe` produces `release/Mapa de relaciones.exe`.

**Phase gate**
- [x] `npm test` green; `npm run build:exe` succeeds.
- [x] Manual: double click opens the app with no terminal window; closing and reopening keeps the lists; Guardar, Cargar, Importar CSV and Exportar PNG work.

---

## Later (not in this plan)

Phone layout (tabs, pinch zoom, 44 px controls), PWA. Each needs its own short plan when wanted.
