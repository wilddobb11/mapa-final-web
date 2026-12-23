# Timeline and Statuses Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give each role a timeline of independent scenes, with character statuses and "Ver cambios".

**Architecture:** Every scene owns its relations table and statuses; `role.relations` and `role.statuses` are the very objects of the scene on screen, so matrix, map, search and file code keep reading what they read today. Scenes that have not changed their relations share one table, copied on the first write.

**Tech Stack:** Vite, Vitest (node, `fake-indexeddb`; UI checked in headless Chrome with a temporary profile), vanilla JS, IndexedDB, Canvas 2D. Zero runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-22-timeline-design.md` (approved 2026-12-22). Also read `CLAUDE.md` and `docs/progress.md`.

## Phase status

Update when a phase is approved. Values: ☐ pending, ◐ in progress, ✔ approved by the user.

| Phase | Name | Tasks | Status |
| --- | --- | --- | --- |
| 1 | Scene model, file format v2, measurement | 1-4 | ✔ approved |
| 2 | Store, undo and autosave per scene | 5-6 | ✔ approved |
| 3 | Bottom bar, scene list, views follow the scene | 7-8 | ✔ approved |
| 4 | Statuses and "Muerto" | 9 | ✔ approved |
| 5 | Ver cambios, example, docs, final review | 10-11 | ✔ approved |

## Execution protocol

1. Work on branch `timeline` from `master`. **`master` is fast-forwarded only after Phase 5 is approved** (a half-built version must never become the one in use). Push only when the user asks.
2. At the end of each phase: write its entry in `docs/progress.md` ("approved by user: no"), STOP and report in Spanish.
3. **The user tests only in a private window** until Phase 5: every page opened from `file://` shares the autosave, and a new build upgrades it. Say this in every phase report.
4. Never touch the user's data or `%LOCALAPPDATA%\friends`; do not build or run the `.exe` unless asked.
5. Following `CLAUDE.md`, a phase is committed only after the user approves it; the "commit" steps in the tasks are done then. Commits end with the attribution lines given by the session.

## Global Constraints

- Zero runtime dependencies; single `index.html` from `file://`; UI text in Spanish; code and docs in English.
- An edit, move or delete in one scene never changes another scene.
- Do not change approved behavior beyond what the spec's "What changes in existing behavior" lists; raise anything else with the user first.
- Version 1 files keep loading. No character or scene limit.
- Up to about 100 characters and 150 scenes: switching scenes under 100 ms. Long operations use the existing loading screen.
- Keyboard and screen reader access, light and dark themes.

## Review Focus

- A table shared by several scenes is edited: only the scene on screen may change (Task 2).
- The matrix editor or a dialog is open while the scene changes: nothing may be saved into the wrong scene (Task 8).
- The database upgrade fails or an older tab is open: the old data stays readable (Task 6).
- A damaged version 2 file (table or status index out of range): a Spanish message, nothing loaded (Task 3).
- Undo after switching scenes, or of an edit made in a scene that was then deleted (Task 5).

---

# Phase 1: Model, format, measurement

### Task 1: Scene operations

**Files:** Create `src/model/timeline.js`, `tests/timeline.test.js`. Modify `src/model/role.js` (`createRole`), `src/model/journal.js`.

**Interfaces (produces):**
- Role fields: `scenes: Scene[]`, `sceneId`, `statusDefs: {id,name,color,symbol}[]` (always holds `{id:'muerto', name:'Muerto', color:'#777777', symbol:'✝'}`), `statuses`.
- `Scene = {id, name, label, tableId, relations, statuses}`; `statuses` is `{characterId: statusId[]}`.
- Invariant: `role.relations === current.relations` and `role.statuses === current.statuses`.
- `ensureTimeline(role): role` (adds one scene "Escena 1" around existing relations), `currentScene(role)`, `showScene(role, id)` (not recorded), `newScene(role): Scene` (copies the last, appends, shows), `duplicateScene(role, id): Scene` (inserts after, shows), `moveScene(role, id, toIndex)`, `deleteScene(role, id)` (throws `RoleError` on the last one; shows the previous one), `renameScene(role, id, {name, label})`.

- [x] Failing tests: `createRole` has one scene "Escena 1"; `newScene` after showing scene 1 of 3 copies scene 3 and appends; `duplicateScene` inserts after the given one; `moveScene` changes only the order (deep equal of every scene before and after); deleting the current scene shows the previous (the next for the first); the last scene cannot be deleted; `revert` of each operation restores order, content and `sceneId`; copies share `tableId` and the table object.
- [x] Implement; `npm test`; commit.

### Task 2: Edits stay in their scene

**Files:** Modify `src/model/role.js`, `src/model/journal.js`; test in `tests/timeline.test.js`.

**Interfaces:**
- `setRelation` (same signature) first makes the current table its own: new `tableId`, shallow copy, assigned to the scene and to `role.relations`.
- `setStatus(role, characterId, statusId, on)`, `saveStatusDef(role, {id?, name, color, symbol})`, `removeStatusDef(role, id)` (removes it from every scene; `'muerto'` cannot be removed or renamed).
- `removeCharacter` clears the character from every table and every scene's statuses; its undo restores all, keeping the sharing.

- [x] Failing tests: duplicate, edit a relation in the copy, the original is unchanged (and the reverse); a status set in one scene is absent from the others; undo of a relation edit; remove a character present in 3 scenes and undo (all restored, shared tables still shared); removing a status definition and undo; empty name or symbol throws `RoleError` in Spanish.
- [x] Implement; `npm test`; commit.

### Task 3: File format version 2

**Files:** Modify `src/model/fileFormat.js`; test `tests/fileFormat.test.js`.

**Format:** `{formato, version: 2, nombre, personajes, posiciones, estados: [{nombre, color, simbolo, muerto?}], tablas: [[[de, a, valor, tipo]]], escenas: [{nombre, etiqueta, tabla, estados: {"<personaje>": [<estado>]}}], escenaActual}`; `de`, `a`, `tabla`, statuses and `escenaActual` are indexes. Each distinct `tableId` is written once.

- [x] Failing tests: round trip of a role with 3 scenes (2 sharing a table) keeps content and sharing; a version 1 file loads as one scene with its matrix; a table, character, status or scene index out of range, a value outside -10..10, a missing or empty `escenas`, or `version: 3` throw `FileFormatError` with a Spanish message.
- [x] Implement `serializeRole` (version 2) and `parseRole` (1 and 2); update the callers' tests (`migrate`, `legacyStorage`, golden files stay version 1 inputs); `npm test`; commit.

### Task 4: Measure a large campaign

**Files:** Modify `bench/generate.js` (`createCampaign(characters, perCharacter, scenes, seed)`: every scene changes at least one relation), `bench/bench.js`.

- [x] Test the generator (counts, every scene with its own table).
- [x] Measure 50 fully related, 100×20, 300×20 and 1000×20 characters with 150 scenes: heap, file size, serialize, parse, duplicate a scene, switch scenes, remove a character. One profile at a time.
- [x] **Stop.** Report the numbers. If 100×20 is not under 100 ms to switch, or 300×20 cannot save or load, discuss approach B before Phase 2.

---

# Phase 2: Store and autosave

### Task 5: Store

**Files:** Modify `src/model/store.js`, `src/model/history.js` only if needed; test `tests/store.test.js`.

**Interfaces (produces):**
- `store.commit(fn)` records the scene it ran in; `store.undo()` shows that scene, then reverts.
- `store.showScene(sceneId)`: changes view only (bumps `revisionOf`, notifies, not dirty, not undoable, keeps history).
- Scene actions go through `commit`: `commit((r) => newScene(r))`.
- **Changed while building (2026-12-22):** the store keeps no per-scene revisions. `storage` compares each scene and table with what it last wrote (tables by object and by a write stamp, `touch`/`stampOf` in `timeline.js`), so only changed records are written; `storage.save` keeps its signature and `autosave.js` and `main.js` are unchanged. This replaces the `sceneRevision`, `tableRevision`, `changedScenes` and `changedTables` of the first version of this plan.

- [x] Failing tests: undo after switching scenes reverts in the right scene and shows it; undo of delete scene, then of an edit made in it; `showScene` leaves `isDirty` false and `canUndo` unchanged; a relation edit bumps only the current table's revision; removing a character bumps every table that held it.
- [x] Implement; `npm test`; commit.

### Task 6: Autosave per scene (authorized change)

**Files:** Modify `src/model/storage.js`, `src/model/autosave.js`, `src/main.js`; tests `storage`, `autosave`, `migrate`.

**Interfaces:**
- Database version 2: `roles` holds the role without scene bodies (`sceneOrder`), new stores `scenes` (`[roleId, sceneId]`) and `tables` (`[roleId, tableId]`).
- `storage.save({roles, activeId, dirtyIds, changedIds})` as before; for each changed role it writes the role record and the changed scenes and tables, and deletes the ones no longer referenced, in one transaction.
- `storage.load()` returns complete roles with sharing restored.

- [x] Failing tests: round trip with 3 scenes and a shared table; editing one scene puts only its record and table (spy on `put`); deleting a scene or role removes its records; a version 1 database opens, its roles become one-scene timelines, and the raw old records are copied to `backup` inside the upgrade and never deleted; a failing upgrade leaves version 1 intact; stale-tab conflict unchanged.
- [x] Implement; `npm test`, `npm run build`; headless Chrome: build from `master`, save data, open the new build in the same temporary profile, everything is there; commit.

---

# Phase 3: Screen

### Task 7: Bottom bar and scene list

**Files:** Create `src/ui/timeline.js`, `src/model/sceneNav.js` (pure), `tests/sceneNav.test.js`; modify `index.html`, `src/main.js`, `src/styles.css`.

**Interfaces:** `stepScene(role, delta): sceneId` (stops at the ends); `mountTimeline(el, store)`.

**Behavior:** bar under the whole layout: "◀" "▶" (labels "Escena anterior", "Escena siguiente"), a range input, "Name · label (3 de 30)", button "Escenas". The button opens a dialog with the list: select a scene to show it; "Nueva", "Duplicar", "Renombrar", "Subir", "Bajar", "Borrar" (confirm; disabled for the last one). "Ver cambios" is added in Task 10.

- [x] Failing tests for `stepScene`; implement; `npm test`, build.
- [x] Headless Chrome: every action by mouse and keyboard, focus returns, both themes, 320 px width without horizontal scroll, 150 scenes. Commit.

### Task 8: Views follow the scene

**Files:** Modify `src/ui/matrix.js`, `src/ui/map.js`, `src/ui/topbar.js` as needed.

- [x] Headless Chrome first (expected to fail where noted): switch scene with the matrix editor open (**the editor must close**); start "Generar mapa" and switch scene (nothing is committed); search active while switching (list, counter and map follow); node positions identical in every scene; "Guardar" then "Cargar" keeps all scenes; CSV import adds characters to every scene.
- [x] Fix; `npm test`, build; commit.

---

# Phase 4: Statuses

### Task 9: Statuses on screen

**Files:** Create `src/model/statusView.js` (`statusSymbols(role, characterId): string`, `isDead(role, characterId): boolean`), `src/ui/statuses.js` (dialog "Estados"); modify `src/ui/characters.js`, `src/ui/matrix.js`, `src/ui/map.js`, `src/styles.css`; test `tests/statusView.test.js`.

**Behavior:** character editor section "Estados en esta escena" with one checkbox per definition and a button "Editar estados…" (dialog: add, rename, color, symbol, delete with confirmation). Symbols by the name in the list, matrix headers and map labels (also in the PNG); dead characters drawn gray with ✝; their relations stay editable. Accessible names include the status names.

- [x] Failing tests (order of symbols = order of definitions; no status gives ''); implement; `npm test`, build; headless Chrome; commit.

---

# Phase 5: Changes, example, close

### Task 10: Ver cambios

**Files:** Create `src/model/changes.js`, `tests/changes.test.js`; modify `src/ui/timeline.js`, `matrix.js`, `map.js`, `characters.js`, `options.js`, `src/model/settings.js`.

**Interfaces:** `sceneChanges(role): {relations: Set<"from|to">, removed: Set<"from|to">, characters: Set<id>}` compared with the previous scene in the current order (empty on the first; `characters` = statuses changed). Settings: which of matrix, map and list highlight (all on).

- [x] Failing tests: changed value, changed type, added, removed, status added and removed, first scene, result follows a move.
- [x] Toggle "Ver cambios" in the bar (not saved); highlights in each view, removed relations as faint marked lines; checkboxes in Opciones. `npm test`, build, headless Chrome; commit.

### Task 11: Example, docs, final check

**Files:** `src/ui/example.js`, `src/ui/tutorial.js`, `README.md`, `CLAUDE.md`, `docs/progress.md`, `tests/example.test.js`.

- [x] Example role: 3 scenes with relation changes and statuses (failing test first). Tutorial step and README lines for scenes and statuses.
- [x] Final whole-branch review by a fresh reviewer; fix in one wave.
- [x] `npm test`, `npm run build`, `npm run bench`; accessibility scan of the new screens. Commit (waits for approval).
