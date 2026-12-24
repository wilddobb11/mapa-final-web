# Drawing Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Closed plan.** The step boxes below were not ticked while working; the phase table and `docs/progress.md` are the record of what was done.

**Goal:** Draw a whole map by hand, layer by layer, inside the maps tab.

**Architecture:** A layer of a map content gets an optional `drawing`: a background color and a list of marks. Drawing and marks are immutable, replaced with a new id on every change, and written once in the file and the autosave, as fog is. Living inside the layer, a drawing follows the layer through scenes, apply, deletion and undo.

**Tech Stack:** Vite 8, plain JavaScript, canvas 2D (`Path2D`), IndexedDB, Vitest + fake-indexeddb. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-drawing-design.md`

## Global Constraints

- Zero runtime dependencies; one `index.html` that works from `file://`; UI text in Spanish; code and docs in English; no extra features.
- **Do not change approved behavior without the user's authorization.** What this plan modifies: a button and bar on the maps tab; "Aplicar capa / mapa" also carry drawings; export and "Ajustar" count them; file format 4 -> 5; autosave database 4 -> 5 (older builds open neither). Files of versions 1 to 4 and the current autosave keep loading.
- Switching scenes under 100 ms with about 100 characters and 150 scenes; panning stays fluid (under 16 ms a frame) on a layer with 1000 marks.
- An unchanged drawing is never repeated in the file or the autosave.
- Browser checks use a temporary profile only. Tests never touch the user's real data.
- Work on branch `draw`. Commit per task. No push unless the user asks.

## Review Focus

1. A brush press that does not move: it paints a dot, as one undo step (Task 1).
2. The eraser over nothing: no undo step, no new ids (Task 1).
3. A later scene whose drawing was cleared on purpose: applying asks, it is not silently drawn again (Task 9).
4. A hostile file (mark index out of range, coordinates like 1e12, endless text, unknown kind): refused with a Spanish message, nothing loaded (Task 2).
5. A mark moved after being erased: its gaps move with it; what is drawn later is not erased (Tasks 1, 4).

## Phase status

| Phase | Name | Tasks | Status |
| --- | --- | --- | --- |
| 1 | Model, file, autosave, painting, measurement | 1-4 | ✅ approved 2026-12-23 |
| 2 | Drawing mode | 5-6 | ✅ approved 2026-12-23 |
| 3 | Select, text, grid | 7-8 | ✅ approved 2026-12-23 |
| 4 | Apply to later scenes | 9 | ✅ approved 2026-12-23 |
| 5 | Docs and final review | 10 | ✅ approved 2026-12-23 |

At the end of each phase: write its entry in `docs/progress.md` ("approved by user: no"), update `docs/testing.md` and `docs/conversations.md`, then stop and report in Spanish.

## Data

```js
layer.drawing  // absent: never drawn
  = { id, fill: '#rrggbb' | null, marks: Mark[] }   // marks: [] means cleared on purpose
Mark = { id, kind: 'stroke', color, width, points }            // brush and line; points [[x, y]]
     | { id, kind: 'shape', color, width, filled, shape }      // rect, circle, polygon as places use
     | { id, kind: 'text', color, size, x, y, text }           // text: 1..200 characters
// any mark may carry: dx, dy (moved), gaps: [{ r, points }] (erased, in the mark's own coordinates)
```

---

# Phase 1: Model, file, autosave, painting, measurement

### Task 1: Drawing model

**Files:** Create `src/model/drawing.js`, `tests/drawing.test.js`. Modify `src/model/maps.js` (export what `drawing.js` needs to replace a content without the `JSON.stringify` comparison of `edit`).

**Interfaces — Produces:**
- `drawingOf(role, mapId, layerId)` -> drawing | null
- `addMark(role, mapId, layerId, mark)` (without id) -> id
- `eraseMarks(role, mapId, layerId, { r, points })`
- `moveMark(role, mapId, layerId, markId, dx, dy)`, `removeMark(role, mapId, layerId, markId)`
- `setFill(role, mapId, layerId, colorOrNull)`
- `hitMark(marks, point, tolerance)` -> id | null (topmost; erased parts do not count)
- `markBounds(mark)` -> `{x, y, w, h}`; `drawingBounds(drawing)` -> box | null (text width estimated as `length * size * 0.6`)
- `isMark(mark)` -> boolean

- [ ] **Step 1: Failing tests:** `a mark is added and undone`; `a one-point stroke is kept`; `eraser over nothing makes no undo step`; `eraser gives a gap only to the marks it touches, keeping the points near each`; `a mark drawn after erasing has no gap`; `moving keeps the gaps with the mark`; `removing the last mark leaves marks: []`; `a fill alone makes a drawing; setting the same fill adds no step`; `hitMark takes the topmost and skips erased parts`; `an edit in one scene leaves the drawing of the others`; `invalid marks are refused` (bad kind, color, width, coordinates, empty or 201-character text).
- [ ] **Step 2:** `npx vitest run tests/drawing.test.js` -> FAIL.
- [ ] **Step 3:** Implement. Strokes go through `makeStroke` of `fog.js` (with `r = width / 2`) for thinning, rounding and the 2000-point limit; colors through `normalizeColor`; errors are `RoleError` in Spanish. Each change builds a new content, layer, drawing and changed mark; the rest are the same objects.
- [ ] **Step 4:** `npm test` -> all pass. Commit `feat: drawing model`.

### Task 2: File format version 5

**Files:** Create `src/model/fileDrawing.js`, `tests/fileDrawing.test.js`. Modify `src/model/fileMaps.js`, `src/model/fileFormat.js`, tests that assert version 4.

**Interfaces — Produces:** `serializeDrawings()` -> `{ layer(layer) -> {} | { dibujo: index }, fields() -> { figuras, dibujos } }`; `parseDrawings(data, fail)` -> `(layerEntry) -> drawing | undefined`. File: `version: 5`; `figuras` (each mark once), `dibujos: [{ fondo, figuras: [index] }]`; a layer in `contenidos` carries `dibujo`.

- [ ] **Step 1: Failing tests:** `round trip keeps fill, the three kinds, offsets and gaps`; `a drawing shared by many scenes is written once`; `a mark shared by two drawings is written once`; `a cleared drawing stays cleared`; `versions 1 to 4 load with no drawing`; `a hostile file is refused` (one case each: index out of range, coordinate 1e12, 201-character text, unknown kind, `__proto__`).
- [ ] **Step 2:** `npx vitest run tests/fileDrawing.test.js` -> FAIL.
- [ ] **Step 3:** Implement, with field names in Spanish like the rest of the file; validate with `isMark`.
- [ ] **Step 4:** `npm test`. Commit `feat: drawings in the file format`.

### Task 3: Autosave

**Files:** Modify `src/model/storage.js`; create `tests/storageDrawing.test.js`.

**Interfaces:** database `VERSION = 5`; stores `drawings` (key `[roleId, id]`: fill and mark ids) and `marks` (key `[roleId, id]`), both written only when not stored yet, as `fogs` and `strokes`; a stored content holds the drawing id.

- [ ] **Step 1: Failing tests:** `save and load keep drawings and their sharing`; `a second save after one stroke writes one mark, one drawing and one content`; `a version 4 database opens and keeps its lists`.
- [ ] **Step 2:** run -> FAIL. **Step 3:** implement. **Step 4:** `npm test`. Commit `feat: drawings in the autosave`.

### Task 4: Painting and measurement

**Files:** Create `src/ui/drawPaint.js`. Modify `src/ui/fogPaint.js` (`createFogCache(paint = paintFog)`, so both use one cache), `bench/generate.js` (`createDrawCampaign(n, scenes, { marks = 1000 })`), `bench/bench.js`.

**Interfaces — Produces:** `paintDrawing(canvas, marks, view, size, unused, dpr, from)` with the signature of `paintFog`. A mark with gaps is painted and cut on a spare canvas, copying only its own box.

- [ ] **Step 1:** Implement the painter and the campaign (every layer of every map with `marks` strokes, shapes and texts, one in ten partly erased, grown scene by scene).
- [ ] **Step 2:** `npm run bench` with the new profile (file size, save, load, switch) and a headless Chrome script: first paint, pan frame, one more mark, autosave write, at 1366 x 768 with 1000 and 5000 marks.
- [ ] **Step 3:** If panning is over 16 ms or switching over 100 ms at 1000 marks, stop and report before going on. Commit `feat: paint drawings; measure`.

---

# Phase 2: Drawing mode

### Task 5: The "Dibujar" bar

**Files:** Create `src/ui/drawTools.js`. Modify `src/ui/places.js` (the `fogOn` flag becomes `mode: 'places' | 'fog' | 'draw'`; drawing in `drawGround`; `stopDrawing()` in the returned object), `src/main.js` (call it when the relation tab is shown), `src/styles.css`.

**Interfaces — Consumes:** Task 1 and Task 4. **Produces:** `createDrawTools({ store, mapId, view, center, redraw, onChange, shown, focusMap, leave })` with the shape of `createFogTools` (`bar, tool, hint, sync, reset, down, move, up, cancel, click, key, draw`).

Bar, in order: "Mover", "Pincel", "Línea", "Rectángulo", "Círculo", "Polígono", "Goma"; color (`<input type="color">`, default `#808080`); width "Fino / Medio / Grueso" = 3 / 8 / 20 map units (eraser radius 10 / 25 / 60); "Relleno"; "Fondo" (color and "Sin fondo", default); "Capa" (chooser that sets `activeLayerId`); "Listo".

Behavior: "Dibujar" sits next to "Niebla"; entering one leaves the other. While on, no character, group or place is hit, moved or selected, and the relation bar is hidden. Entering the player view leaves the mode, and leaving that view does not restore it. Entering again keeps tool, color, width and fill. Esc drops what is in progress, else leaves, wherever the focus is (not with a dialog open, not on key repeat). "Listo" and Esc give the focus to "Dibujar". A hidden layer shows the existing message. Each layer paints: fill (whole visible area), image, drawing, places, fog.

- [ ] **Step 1:** Failing tests in `tests/drawing.test.js` for the mark each tool makes from its points (`markFrom(tool, points, style)` -> mark | null, in `drawing.js`: line is a two-point stroke; rect, circle and polygon too small give null).
- [ ] **Step 2:** Implement `markFrom`, then the bar and the mode. Pointer and keyboard as in `fogTools.js`.
- [ ] **Step 3:** `npm test`, `npm run build`. Headless Chrome: every tool by mouse and by keyboard; eraser opens a gap in a wall; fill and "Sin fondo" over a lower layer; faded and hidden layer; a press over a character draws and does not move it; Listo, Esc, tab switch; undo and Ctrl+Z; earlier map and fog checks; both themes; 320, 360 and 768 px high; no page errors. Commit `feat: drawing mode`.

### Task 6: Seeing and exporting

**Files:** Modify `src/model/boardView.js` (layers carry `drawing`; `exportArea` adds `drawingBounds`), `src/ui/places.js` (`fit`, `exportCanvas`); tests `boardView`, `playerBoard`.

- [ ] **Step 1: Failing tests:** `layers carry their drawing`; `a hidden layer gives none`; `players get the drawing of visible layers`; `the export area includes the drawing`; `a board with only a drawing is not empty`.
- [ ] **Step 2:** Implement; the export fills each layer's background color over its whole area.
- [ ] **Step 3:** `npm test`. Headless: player view with a drawing under fog, from its first frame; export with fill, faded layer and fog absent; "Ajustar". Commit `feat: drawings in the player view and the export`.

---

# Phase 3: Select, text, grid

### Task 7: "Seleccionar"

**Files:** Modify `src/ui/drawTools.js`.

A press takes the topmost mark (`hitMark`); dragging moves it, one undo step on release; "Borrar" (red) and the Delete key remove it. Keyboard: arrows move a cursor, Enter picks what is under it, arrows then move the mark (a held arrow is one undo step, as `placeTools.js` does), Esc lets go. A mark hidden by a scene change or undo is let go.

- [ ] **Step 1:** Implement. **Step 2:** `npm test`; headless: move and delete each kind by mouse and keyboard, a gap moves with its mark, a press on an erased part selects nothing, one undo per move. Commit `feat: select, move and delete marks`.

### Task 8: "Texto" and "Cuadrícula"

**Files:** Modify `src/ui/drawTools.js`, `src/ui/places.js`.

"Texto": click or Enter at the cursor, `window.prompt('Texto:')`, sizes "Pequeño / Mediano / Grande" = 16 / 28 / 48 in the same chooser as the widths. "Cuadrícula": lines every 50 map units over the map while drawing; not saved, not exported, not in the player view, no snapping.

- [ ] **Step 1:** Implement. **Step 2:** `npm test`; headless: text placed, cancelled and empty (nothing added), long text refused with a message, grid absent from export and player view. Commit `feat: text and grid`.

---

# Phase 4: Apply to later scenes

### Task 9: Drawings in "Aplicar"

**Files:** Modify `src/model/apply.js`, `src/ui/applyDialog.js`, `tests/apply.test.js`.

**Interfaces:** `planApply` gives, for a layer present in both scenes and only for a layer or map target, a change `{ element: 'drawing', id: layerId, layerId, name, kind: 'add' | 'overwrite' | 'delete' }` (`ask` false only for `add`). Equal means same fill and marks, ids aside. A missing layer brings its drawing with it. A single place never touches drawings.

- [ ] **Step 1: Failing tests:** `a scene without a drawing gets it unasked`; `a different one is asked about once`; `a cleared one is asked about`; `a drawing only in the later scene is asked about (keep or delete)`; `equal drawings made apart are not a change`; `applying a place leaves drawings`; `one apply is one undo`; `refusing to recover a layer asks nothing about its drawing`; `scenes that shared a content still share it`.
- [ ] **Step 2:** run -> FAIL. **Step 3:** implement; the question reads "En «…», el dibujo de la capa «…» es distinto" / "solo está en esa escena".
- [ ] **Step 4:** `npm test`; headless with 30 scenes: apply layer and map, the questions, one undo. Commit `feat: apply drawings to the later scenes`.

---

# Phase 5: Docs and final review

### Task 10: Example, tutorial, README, review

**Files:** Modify `src/ui/example.js` (a few walls and a label on the example map), `src/ui/tutorial.js` (a drawing paragraph in the "Mapas" step), `README.md` (one line), `tests/example.test.js`, the documents.

- [ ] **Step 1:** Failing test `the example map has a drawing`; implement; tutorial and README.
- [ ] **Step 2:** `npm test`, `npm run build`, `npm run bench`, `npm run bench:browser`, axe on the drawing bar in both themes, all earlier headless checks.
- [ ] **Step 3:** One independent reviewer reads the whole branch; fix what it finds, each with a test seen failing first.
- [ ] **Step 4:** Documents (`progress.md`, `testing.md`, `conversations.md`, `README.md` of docs, `CLAUDE.md` handover). Commit `docs: drawing tools`.
