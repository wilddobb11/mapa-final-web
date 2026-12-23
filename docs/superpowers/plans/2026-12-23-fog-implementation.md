# Fog of War and Player View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Closed plan.** The step boxes below were not ticked while working; the phase table and `docs/progress.md` are the record of what was done.

**Goal:** Fog of war per layer and scene, "Oculto para jugadores" marks and a player view that is safe to show.

**Architecture:** Fog is the list of what was done to a layer (cover or reveal a shape). Like map contents, a layer's fog is never mutated, only replaced, and each action is immutable and written once in the file and in the autosave. The player view is the same canvas built from a filtered board, with the fog opaque.

**Tech Stack:** Vite 8, plain JavaScript, canvas 2D (`Path2D`), IndexedDB, Vitest + fake-indexeddb. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-fog-design.md`

## Global Constraints

- Zero runtime dependencies; one `index.html` that works from `file://`; CSP unchanged. UI in Spanish, code and docs in English.
- **Do not change approved behavior without the user's authorization.** What this plan modifies: file format 3 -> 4; autosave database 3 -> 4 (an older build cannot open it afterwards); `makeScene`, `setBoard` and scene copies carry two more fields; `validPlace` keeps the new mark; `buildBoard` takes options; `store` can restrict undo. Nothing else behaves differently while no fog or mark is used.
- Never lose user data: versions 1-3 and databases 1-3 keep loading; old records are never rewritten by the upgrade.
- In the player view nothing covered or marked hidden appears, not for one frame.
- Switching scenes under 100 ms (about 100 characters, 150 scenes); the file and autosave do not repeat unchanged fog.
- Each phase ends with its entry in `docs/progress.md`, `docs/testing.md` and `docs/conversations.md`, and a stop for the user's review. Commits per task on branch `fog`, as in the maps plan. No push, merge or `.exe` unless asked.

## Phase status

| Phase | Name | Tasks | Status |
| --- | --- | --- | --- |
| 1 | Model, file, autosave, measurement | 1-4 | ✔ approved |
| 2 | Fog on the master's screen | 5-6 | ✔ approved |
| 3 | Hidden marks and player view | 7-9 | ✔ approved |
| 4 | Docs and final review | 10 | ✔ approved |

## Review Focus

1. A file or autosave from before this delivery (version 3, database 3) opens unchanged and can be saved (Tasks 3, 4).
2. Ctrl+Z pressed repeatedly in the player view never reaches an edit made before entering it (Task 8).
3. Applying fog twice, or from a scene where something was covered again, never covers anything in a later scene (Task 2).
4. Deleting a character, a status, a layer or a map that has marks or fog, then undoing, restores them; the file then saves and reloads (Tasks 1, 3).
5. A character behind a full zone's counter, in a group or with a hidden "Muerto" reveals nothing extra to players (Task 7).

---

## Phase 1: Model, file, autosave, measurement

### Task 1: Scene data and fog model

**Files:** Create `src/model/fog.js`, `tests/fog.test.js`. Modify `src/model/timeline.js`, `src/model/journal.js`, `src/model/maps.js`, `src/model/role.js`.

**Interfaces (produces):**
- Scene fields `fog` = `{ [mapId]: { [layerId]: Fog } }` and `secrets` = `{ [characterId]: { self?: true, statuses?: string[] } }`, never mutated; aliases `role.fog`, `role.secrets`. `makeScene(name, label, tableId, relations, statuses, maps, spots, groups, fog = {}, secrets = {})`.
- `Fog = { id, ops: Op[] }`; `Op = { id, cover: boolean, shape, except?: shape[] }`; a reveal does not touch what its `except` shapes hold. Shapes: `rect`, `circle`, `polygon` as places; `{ type: 'stroke', r, points }`; `{ type: 'all' }`.
- `fogOf(role, mapId, layerId): Fog | null`
- `addFog(role, mapId, layerId, cover, shape)`; `coverAll(role, mapId, layerId)` (the list becomes one `all` cover); `revealAll(role, mapId, layerId)` (removes the entry). A reveal on a layer with no fog, and any call that changes nothing, records nothing.
- `isCovered(ops, [x, y]): boolean`
- `shapeFromPlace(shape)`: the place's shape; a pin gives a circle of `PIN_REVEAL = 100`.
- `makeStroke(points, r)`: drops points closer than `r / 4` to the last kept one (first and last stay); at most 2000 points.

- [ ] **Step 1: Failing tests** in `tests/fog.test.js`:
  - `starts uncovered`: `fogOf` is null, `isCovered([], [0,0])` false.
  - `the last action on a point decides`: cover all, reveal a rect, cover a circle inside it: centre of circle true, rest of rect false, outside true.
  - `a stroke covers what lies within its radius`: points `[[0,0],[100,0]]`, r 10: `[50,9]` true, `[50,11]` false.
  - `a new or duplicated scene keeps the fog and editing one leaves the other`.
  - `undo restores fog` (through `createStore`), and `revealAll then undo`.
  - `deleting a map drops its fog and undo brings it back`.
  - `revealing an uncovered layer records nothing` (`store.commit` with `ifChanged`: `canUndo()` false).
- [ ] **Step 2:** `npm test -- fog` -> fails (module missing).
- [ ] **Step 3:** Implement. `setBoard` and the `board` journal entry also hold `fog` and `secrets`; `ensureTimeline` defaults both to `{}`; `insertCopy` passes them; `showBoard` sets the aliases; `deleteMap` drops the map's fog. `isCovered` walks `ops` from last to first: a shape op containing the point returns its `cover`; unless one of its `except` shapes contains it; default false.
- [ ] **Step 4:** `npm test` -> all pass.
- [ ] **Step 5:** Commit `feat: fog of a layer per scene`.

### Task 2: Apply fog to later scenes

**Files:** Modify `src/model/fog.js`, `tests/fog.test.js`.

**Interfaces:** `applyFog(role, { mapId, layerId }): number` of scenes changed; without `layerId`, every layer of the map. For each later scene that has fog on the layer, append the reveals made here (with the later covers as `except`), skipping those already there with nothing covered since. Scenes that shared a `Fog` object share the result. What was never covered here is not spread. (Changed while building: the first form, a nested reference to the fog here, doubled in size when applied scene after scene.)

- [ ] **Step 1: Failing tests:** `adds what is uncovered here` (both reveals visible there); `never covers again` (here reveals A then covers it; there had A revealed: stays); `a layer with no fog here is left alone there`; `applying twice adds one op`; `one undo step for all scenes`; `scenes that shared fog still share it`.
- [ ] **Step 2:** fail. **Step 3:** implement. **Step 4:** `npm test` pass. **Step 5:** commit `feat: apply fog to the following scenes`.

### Task 3: File format version 4 and marks on places

**Files:** Create `src/model/fileFog.js`. Modify `src/model/fileFormat.js`, `src/model/fileMaps.js`, `src/model/maps.js`, `src/model/apply.js`, `src/model/timeline.js`, `src/model/role.js`; `tests/fileFog.test.js`, `tests/apply.test.js`, `tests/maps.test.js`, `tests/fileFormat.test.js`.

**Interfaces:**
- Place: optional `secret: true`. Character and status marks: `setSecret(role, characterId, on, statusId?)` in `placement.js`; `isSecret(role, characterId, statusId?)`. `withoutCharacter` also returns `secrets`.
- File: `version: 4`; top level `trazos` (each op once, with `salvo` for its exceptions) and `nieblas` (lists of op indexes); each scene `niebla: { mapIndex: { layerId: nieblaIndex } }` and `secretos: { characterIndex: { propio, estados: [statusIndex] } }`; places `oculto: true`.
- `serializeFog(role, characterIndex, statusIndex)` / `parseFog(role, data, characterIds, statusIds, fail)`, shaped like `serializeMaps` / `parseMaps`.

- [ ] **Step 1: Failing tests:** `round trip keeps fog, exceptions and marks`; `an op shared by many scenes is written once`; `versions 2 and 3 load with no fog and no marks`; `a hostile file is refused` (bad shape, coordinate beyond `MAX_COORDINATE`, stroke over 2000 points, index out of range); `fog of a layer the scene lacks is dropped`; `saves after deleting a status that was marked`; in apply tests: `a mark alone is not a conflict` and `an added or overwritten place takes the mark`; in maps tests: `updatePlace keeps the mark`.
- [ ] **Step 2:** fail.
- [ ] **Step 3:** Implement. In `parseTimeline` maps are parsed for `version >= 3` (today `=== VERSION`) and fog for 4. `samePlace` ignores `secret`; `validPlace` keeps it (only when true).
- [ ] **Step 4:** `npm test` pass. **Step 5:** commit `feat: file format 4 with fog and hidden marks`.

### Task 4: Autosave and measurement

**Files:** Modify `src/model/storage.js`, `bench/generate.js`, `bench/bench.js`; create `tests/storageFog.test.js`, `src/ui/fogPaint.js`.

**Interfaces:**
- Database version 4: stores `fogs` (`[roleId, id]`, `{ ops: opId[] }`) and `strokes` (`[roleId, id]`, one op). Scene records hold `fog` as ids.
- `paintFog(ctx, ops, view, size, color)`: paints the covered area of a canvas of `size` CSS pixels; `Path2D` per op in world units, cached in a `WeakMap`; an op with `except` is painted on its own canvas, the exceptions cut out, before it is used; ops outside the view are skipped.
- `createFogCache().mask(key, ops, view, size, color, dpr)`: the painted fog with a 256 px margin, reused while panning; new actions are painted over it. The screen uses this.
- `createFogCampaign(n, scenes, { strokes })` in `bench/generate.js`, on top of `createMapCampaign`.

- [ ] **Step 1: Failing tests** in `tests/storageFog.test.js`: `fog and marks come back after save and load`; `an unchanged op is not written again`; `a version 3 database loads and saves` (create it with `indexedDB.open(name, 3)` and the version 3 stores); `deleted fog leaves no records`; `a missing op record makes the data unreadable and a copy is kept`.
- [ ] **Step 2:** fail.
- [ ] **Step 3:** Implement. `onupgradeneeded` must create `contents` and `images` only when `oldVersion < 3` (today it always does, which would fail from version 3). Add both stores to `DATA_STORES`, `writeRole`, the role deletion and `backupUnreadable`. `splitRole` leaves out `role.fog` and `role.secrets`.
- [ ] **Step 4:** `npm test` pass; `npm run build` OK.
- [ ] **Step 5: Measure** and write the figures in the progress entry: (a) 100 characters, 150 scenes, 9 layers, fog growing to 1000 strokes per layer: file size, save, load, first autosave, autosave after one stroke, scene switch; (b) headless Chrome, `paintFog` at 1366 x 768 while panning, 1000 and 5000 strokes. Expected: scene switch < 100 ms; a paint of 1000 strokes < 16 ms. If painting misses it, cache the mask while the fog and scale are unchanged, measure again, and tell the user.
- [ ] **Step 6:** Commit; progress entry; **stop for the user's review**.

---

## Phase 2: Fog on the master's screen

### Task 5: Draw the fog and work on it

**Files:** Create `src/ui/fogTools.js`. Modify `src/ui/places.js`, `src/styles.css`.

**Interfaces:** `createFogTools({ store, mapId, view, center, redraw, onChange, shown, players })` with the same methods `places.js` calls on `createPlaceTools` (`down`, `move`, `up`, `cancel`, `click`, `key`, `draw`, `sync`, `flush`, `hint`); `players()` true limits "Lugar" to places without `secret`.

- A toolbar button "Niebla" swaps the place bar for the fog bar: "Destapar" / "Cubrir" (pressed state), "Pincel", "Rectángulo", "Polígono", "Lugar", brush size "Pequeño / Mediano / Grande" (radius 25 / 60 / 150 map units), "Cubrir todo", "Destapar todo".
- `drawGround` paints each layer's fog right after that layer, so it hides that layer and those under it; alpha 0.5 for the master. Characters are drawn above, as today. "Exportar PNG" passes no fog.
- While the fog bar is up, a press on a character works the fog; it does not move the character. A hidden working layer refuses, with the message the place tools use.
- Keyboard: arrows move the cursor, Enter marks (brush: starts and ends a stroke; polygon: adds a point, closes on the last one; "Lugar": reveals the place under the cursor). Esc cancels the draft, then leaves the tool.

- [ ] **Step 1: Failing test** for the only new pure function, `fogShape(tool, points, r, places)` exported by `src/model/fog.js`: rect from two corners, polygon needs 3 points, stroke from `makeStroke`, place gives `shapeFromPlace` of the innermost place, else null.
- [ ] **Step 2:** fail. **Step 3:** implement function and screen. **Step 4:** `npm test`, `npm run build`.
- [ ] **Step 5: Headless check** (temporary profile): cover all, reveal with each of the four tools by mouse and by keyboard, undo, switch scene, hide a layer, two layers stacked (upper fog hides the lower ground), 320 px, both themes, no page errors.
- [ ] **Step 6:** Commit `feat: fog tools on the maps tab`.

### Task 6: Apply fog from the screen

**Files:** Modify `src/ui/places.js`.

- [ ] In the fog bar: "Aplicar niebla de la capa a las siguientes" and "Aplicar niebla del mapa a las siguientes" call `applyFog`; the status line says "Niebla aplicada a las escenas siguientes." or "No había nada que destapar en las siguientes."
- [ ] Headless check: 30 scenes, apply layer and map, one "Deshacer", no page errors. `npm test`, `npm run build`.
- [ ] Commit; progress entry; **stop for the user's review**.

---

## Phase 3: Hidden marks and player view

### Task 7: The players' board and the marks

**Files:** Modify `src/model/boardView.js`, `tests/boardView.test.js`, `src/ui/placeList.js`, `src/ui/characters.js`, `src/ui/places.js`.

**Interfaces:** `buildBoard(role, mapId, { players = false } = {})`; same result shape. Master: places, nodes and statuses that are marked carry `secret: true` (drawn at half opacity). Players: filtered as the spec says.

- [ ] **Step 1: Failing tests:** `players get no character standing under fog of its layer or one above`; `hidden characters and map-hidden ones are left out`; `a hidden Muerto reads alive` (no `dead`, no symbol); `a hidden place is not listed but its characters are`; `a counter is decided by all, counts only the seen, needs its own point uncovered, and has only the number on a hidden place`; `a group counts only the seen and says nothing of others`; `a hidden layer puts no fog`; `no edge reaches someone unseen` (via `boardEdges`); `without players nothing changes` (existing tests stay green).
- [ ] **Step 2:** fail. **Step 3:** implement, using `isCovered` over the fog of the point's layer and of every visible layer above it.
- [ ] **Step 4:** Checkbox "Oculto para jugadores": in the place name/color dialog, in the character editor, and next to each status that is on. `npm test`, `npm run build`; headless check of the three checkboxes, undo and scene switch.
- [ ] **Step 5:** Commit `feat: hidden for players`.

### Task 8: Undo restricted to the view

**Files:** Modify `src/model/store.js`, `tests/store.test.js`.

**Interfaces:** `store.restrictUndo(on)`: while on, `undo()` and `canUndo()` reach only steps recorded since it was turned on.

- [ ] **Step 1: Failing tests:** `undo stops where the restriction began`; `steps made while restricted can be undone, also past 60`; `lifting it gives the whole history back`; `changing list lifts nothing` (still restricted, history empty).
- [ ] **Step 2:** fail. **Step 3:** count steps recorded while restricted. **Step 4:** pass. **Step 5:** commit.

### Task 9: Player view

**Files:** Create `src/ui/playerView.js` (the bar). Modify `src/ui/places.js`, `src/main.js`, `src/styles.css`, `index.html`.

- "Vista de jugadores" on the maps toolbar adds `players` to `body` (CSS hides top bar, side panel, search, tabs, scene bar and the normal toolbars), calls `store.restrictUndo(true)` and **draws synchronously**, so no unfiltered frame is painted.
- Player bar: map selector, working layer selector, one "visible" checkbox per layer (saved as in "Capas"), fog tools of Task 5, "Deshacer", "Escena anterior" / "Escena siguiente" (no names or labels), "Mostrar relaciones a los jugadores" (off on every entry, never saved), "Salir".
- In this view: fog alpha 1; no selection, search, "Ver cambios", pulse, context menu, character or group presses, place tools, dialogs of characters, groups or places; "Delete" does nothing. Esc cancels a fog draft, else leaves. Never saved: the app opens in the master's view.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Headless leak check** with a role whose secrets have unique colors (covered character, hidden character, hidden place, covered place): enter the view and count those colors on the canvas after the first synchronous draw: all 0; no scene or character name in the visible DOM text; repeat after switching scene, map and layer; leave with Esc and see them again. See the check fail with the filter turned off.
- [ ] **Step 3:** Headless: Ctrl+Z stops at entry; keyboard only; 320 px; both themes; axe on the player bar. `npm test`, `npm run build`.
- [ ] **Step 4:** Commit; progress entry; **stop for the user's review**.

---

## Phase 4: Docs and final review

### Task 10: Docs, example, review

**Files:** `README.md`, `src/ui/tutorial.js`, `src/ui/example.js`, `tests/example.test.js`, `docs/*`, `CLAUDE.md`.

- [ ] README "Use": one line on fog, hidden marks and the player view. Tutorial: add to the "Mapas" step how to cover, uncover and open the player view. Example role: its first map starts with no fog (test stays as is).
- [ ] `npm test`, `npm run build`, `npm run bench`, `npm run bench:browser`, earlier headless checks, axe on the fog bar.
- [ ] One independent review of the whole branch (Opus or lower), with this plan's Review Focus; fix Critical and Important, test first.
- [ ] Documents up to date; commit; report; **stop for the user's review**.
