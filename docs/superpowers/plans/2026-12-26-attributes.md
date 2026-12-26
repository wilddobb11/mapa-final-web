# Attributes with colored categories - implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans (the user chose inline implementation with one reviewer at the end). Steps use checkbox (`- [x]`) syntax.

**Goal:** lists get attributes with colored categories, and the maps can be colored by one of them.

**Architecture:** a new model file owns attributes, assignment and the two derived values (a character's color, and its properties plus attributes). Painters, search, missions, CSV and files read through those. Screens: one dialog and one color box.

**Tech stack:** Vite, plain JavaScript, Vitest, `e2e/run.js` (headless Chrome).

**Spec:** [2026-12-26-attributes-design.md](../specs/2026-12-26-attributes-design.md)

## Global constraints

- No new runtime dependencies. UI text in Spanish; code and documents in English.
- Every source file starts with a comment; new files go in the code map of `docs/project.md`.
- Approved behavior changes only as the spec says. Keyboard usable, light and dark.
- Stop after each phase: entry in `docs/progress.md`, then the user's review. Commit when approved; push only when asked.
- Never touch the user's real data.

## Review focus

1. A free property named like an attribute: CSV export then import loses and duplicates nothing.
2. The chosen attribute deleted, and the deletion undone: no stale color on any view.
3. A hand-edited file (unknown index, bad color, repeated name): a clear message, never a half list.
4. Thousands of characters assigned at once: one undo step, no frozen window.
5. Long names and many categories: the color box scrolls and stays inside the map.

---

## Phase 1: data

### Task 1: model and undo

**Files:** create `src/model/attributes.js`, `tests/attributes.test.js`; modify `src/model/journal.js`, `timeline.js` (`ensureTimeline` sets `role.attributes ??= []`), `store.js`.

**Interfaces (produces):**
- `addAttribute(role, name)` and `addCategory(role, attributeId, name, color?)` return the new object; `renameAttribute(role, id, name)`, `removeAttribute(role, id)`, `updateCategory(role, attributeId, categoryId, {name, color})`, `removeCategory(role, attributeId, categoryId)`.
- `assign(role, characterIds, attributeId, categoryId | null)`
- `categoryCounts(role, attributeId)` -> `{ byId: {categoryId: n}, none: n }`
- `colorOf(role, character)` -> `string | null`
- `propertiesOf(role, character)` -> `[{key, value}]`, free properties first
- `store.setColorBy(attributeId | null)`
- Data: `role.attributes = [{id, name, categories: [{id, name, color}]}]`, `character.categories = {attributeId: categoryId}`, `role.colorBy`. Objects are replaced, never mutated. Errors are `RoleError` with Spanish text.

- [x] Write failing tests: empty or repeated name (ignoring case) throws; `colorOf` gives the own color with no or unknown `colorBy`, the category color, and `null` without category; removing a category or attribute leaves characters without it; bulk `assign` is one undo step; undo and redo of every edit; `setColorBy` adds no undo step, marks the list unsaved and bumps its revision.
- [x] `npx vitest run tests/attributes.test.js`: fails.
- [x] Implement. One journal kind `attributes` holds the previous list; assignments go through `updateCharacter`. Default colors cycle those of `role.js`.
- [x] Run again: passes. `npm test` passes.

### Task 2: file and autosave

**Files:** create `src/model/fileAttributes.js`, `tests/fileAttributes.test.js`; modify `src/model/fileFormat.js`; test `tests/storage.test.js`.

**Interfaces:** file version 8: `atributos: [{nombre, categorias: [{nombre, color}]}]`, `personajes[i].categorias: {attributeIndex: categoryIndex}`, `colorearPor: attributeIndex` (absent for the own color).

- [x] Failing tests: a round trip keeps attributes, assignments and `colorearPor`; versions 1 to 7 load with `attributes` empty; unknown index, bad color and repeated name each throw `FileFormatError`; the autosave gives all three back after reload.
- [x] Run: fails. Implement; the autosave database keeps version 5 (the role record already carries the new fields).
- [x] `npm test` and `npm run build` pass. Extend the random campaigns of `tests/random.test.js` with attribute edits.

## Phase 2: editing

### Task 3: "Atributos" window and character editor

**Files:** create `src/ui/attributes.js`; modify `src/ui/topbar.js` ("Archivo" > "Atributos…"), `src/ui/characters.js`, `src/styles.css`, `e2e/run.js`.

**Interfaces:** consumes Task 1. Produces `openAttributesDialog(store, opener)`, built with `modal` and `make` from `ui/dom.js`.

- [x] Add a failing browser group: create "nacionalidad" with "Chileno" and "Venezolano"; assign in the editor; add "Chile Sur" and move one character with "Personajes…"; rename "Chileno"; one "Deshacer" returns a bulk move; the same by keyboard only; Esc closes and the focus returns.
- [x] Implement the window (attributes, categories with color input, "Personajes…" checklist showing each one's current category) and the editor section "Atributos" (one select per attribute, "Sin categoría" first, "Editar atributos…"). Deleting asks first.
- [x] `npm run test:browser` passes.

## Phase 3: colors

### Task 4: painting

**Files:** modify `src/ui/map.js` (`buildModel`), `src/model/boardView.js` (`buildBoard`), `src/ui/placesPaint.js`, `characters.js`, `theme.js`; test `tests/boardView.test.js`, `tests/mapModel.test.js`.

**Interfaces:** node `color` is `colorOf(role, character)`; `null` is painted with a faint neutral fill and a dashed outline. Dead wins and stays solid gray.

- [ ] Failing tests: both models give the category color, `null` without one, the own color by default, and keep `dead`.
- [ ] Implement; the list dot gets a dashed ring class. `npm test` passes.

### Task 5: color box

**Files:** create `src/ui/colorBox.js`; modify `src/ui/map.js`, `places.js`, `src/model/settings.js`, `styles.css`, `e2e/run.js`.

**Interfaces:** `createColorBox(store)` -> `{ el, sync() }`, one per map tab. `getColorBoxFolded()` / `setColorBoxFolded(on)` in settings.

- [ ] Failing browser group: pixel colors on both maps, the list dot, the player view and the PNG; change "Colorear por"; delete the chosen attribute and undo; counts; folded state survives a reload; not shown to players nor in the PNG; 30 long categories scroll; both themes; 360 px.
- [ ] Implement: top left, "Colorear por" ("Color propio" first), categories with counts, "Sin categoría", "Editar atributos…". `npm run test:browser` passes.

## Phase 4: the rest of the app

### Task 6: search and missions

**Files:** modify `src/model/search.js`, `missions.js`, `src/ui/missions.js`; test `tests/search.test.js`, `tests/missions.test.js`.

**Interfaces:** `matchCharacter` and `meets` receive a character whose `properties` come from `propertiesOf`; `propertyKeys(role)` includes attribute names.

- [ ] Failing tests: `chileno` and `nacionalidad chileno` find the character; "nacionalidad igual a chileno" is met; attribute names are offered as mission keys.
- [ ] Implement. `npm test` passes.

### Task 7: CSV

**Files:** modify `src/model/csv.js`, `tests/csv.test.js`.

- [ ] Failing tests: a column named like an attribute (ignoring case) assigns and creates the missing categories; only the first such column does, later ones stay free properties; export writes one column per attribute, even if empty, before the property columns; export then import into a list with the same attributes adds the same data, with a free property of the same name kept; the preview changes nothing.
- [ ] Implement. `npm test` passes.

## Phase 5: closing

### Task 8: documents and review

**Files:** `src/ui/tutorial.js`, `README.md`, `docs/project.md` (features, code map), `docs/testing.md` (guide section 11, CRLF endings), `docs/pending-checks.md`, `docs/conversations.md`.

- [ ] Update the texts; `npm test`, `npm run test:browser`, `npm run bench` with no failed step.
- [ ] One reviewer subagent on the whole branch (not Fable); fix what it finds, tests first.
- [ ] `npm run build:exe`; after approval, move spec and plan into `docs/history.md`.
