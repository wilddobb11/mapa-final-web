# Map-First Interface Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Chosen by the user: inline, no stops between phases, one review by the user at the end with the `.exe`; one independent reviewer (Opus) before that.

**Goal:** The map takes about 70 % of the window and everything else appears when it is needed.

**Architecture:** The three views (Relaciones, Mapas, Matriz) share the center. Over each map lies one flex layout (`.map-overlay`: top row, middle, bottom row), so floating controls never need fixed offsets to avoid each other. The character editor leaves the list and becomes a sheet at the right, coordinated with the layers panel.

**Tech Stack:** Vite, plain JavaScript, Vitest, puppeteer-core. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-26-map-first-interface-design.md`

## Global Constraints

- Branch `map-first`, local commits only. Never push; never touch `master`.
- Before building, copy the current `.exe`; leave the zip on the desktop as it is.
- No change to the data, the `.json` format (8), the autosave, the shortcuts, the PNG or what players see.
- UI text in Spanish; code, comments and documents in English. A new file starts with a comment and goes in the code map.
- Controls 36 px high with a mouse, 44 px with a coarse pointer. Usable down to 360 px. WCAG AA in both themes.

## Review Focus

1. Typing in the sheet and pressing Esc, "×" or another character: what was typed is kept (task 2).
2. The sheet open and the character deleted, undone away, or the list changed: the sheet closes (task 2).
3. "Localizar" and Enter in the search from "Matriz": the relation map is shown first (task 1).
4. The player view with the sheet or "Aspecto" open: neither is seen (tasks 2 and 3).
5. A folded left panel after a restart: it is still folded and can be opened by keyboard (task 2).

**State (2026-12-26):** the five tasks are built; what differs is noted in `docs/progress.md`. Waiting for the user's evaluation.

---

### Task 1: Look, top row, three views, matrix

**Files:** Modify `index.html`, `src/main.js`, `src/ui/topbar.js` (options `views`, `unsaved` are placed in the row), `src/ui/viewMenus.js` (option `onMatrix()`: zoom disabled there), `src/ui/matrix.js` (`CELL_W` 60, editor in a column, text of the empty matrix), `src/styles.css`. Test: `e2e/run.js`.

- [ ] Checks first, in `e2e/run.js`: the three tabs move with the arrows and show one panel; at 1366 x 768 the 8 columns of the example are inside `.matrix-scroll` without scrolling; "Localizar" from "Matriz" shows `#map`; list rows are 36 px high. Run `npm run test:browser`, see them fail.
- [ ] Implement. `wireTabs` takes `tab-map`, `tab-places`, `tab-matrix`; leaving `places` stops the drawing. `onLocate` and `onNext` click `tab-map` when `#matrix` is on screen.
- [ ] `npm test` and the new checks pass. Commit.

### Task 2: Left panel and character sheet

**Files:** Create `src/ui/characterSheet.js`, `src/ui/leftPanel.js`. Modify `src/ui/characters.js` (list only), `src/ui/layersPanel.js`, `src/ui/places.js`, `src/ui/map.js`, `src/model/settings.js`, `src/ui/options.js`, `src/main.js`, `src/styles.css`. Tests: `tests/settings.test.js`, `e2e/run.js`.

**Produces:**
- `mountSheet(el, store, { onLocate, onChange, home })` → `{ show(id, { focus }), follow(id), close(), dismiss(), shownId(), covered(), setMode(mode) }`. `covered()` is the width in pixels it hides of the map (0 when fixed, closed or stacked). `dismiss()` returns whether it closed something; a fixed sheet is not dismissed.
- `mountLeftPanel(panel, button)`; settings `getPanelFolded(storage)` / `setPanelFolded(on, storage)`, default `false`.
- `map.uncover(id)`, `places.uncover(id)`: pan just enough to take a character out from under the sheet.

- [ ] Unit test of the setting; checks: clicking a character opens the sheet with the canvas the same size; Esc closes it and gives the focus back; the five lines of Review Focus that belong here; folding, reload, unfolding by keyboard; "Fijar" in the sheet and in the layers panel are the same choice. See them fail.
- [ ] Implement: the sheet has its own error line; it opens over the map or in a column as `getLayersPanel()` says; opening it closes the layers dropdown and the other way round; with both fixed, the sheet goes over the layers and closing it shows them again.
- [ ] Right click on a character of "Relaciones" and the menu of one on "Mapas" offer "Ver ficha": with the list folded there would be no other way to it.
- [ ] Tests pass. Commit.

### Task 3: "Aspecto" and the tools of places

**Files:** Rename `src/ui/colorBox.js` to `src/ui/aspectBox.js`; modify `fadeControl.js`, `drawToolbox.js`, `map.js`, `places.js`, `settings.js` (`getAspectOpen` / `setAspectOpen`, default `false`, in place of the folded color box), `styles.css`. Tests: `tests/settings.test.js`, `e2e/run.js`.

**Produces:** `createAspectBox(store, fade)` → `{ button, el }`; the button reads "Aspecto" or "Aspecto: <attribute>". `iconButton(name, label, onClick)` in `drawToolbox.js`. `.map-overlay` > `.map-top`, `.map-middle`, `.map-bottom`.

- [ ] Checks: closed at first; opened on one map it is open on the other and after a reload; the button names the attribute; Esc closes it; selecting a place does not change the size of the canvas. See them fail, implement, pass, commit.

### Task 4: Fog, drawing and player view

**Files:** Modify `modeFrame.js` (`{ el, strip, set }`), `fogTools.js` (`toolbox`, `bar`), `drawTools.js`, `places.js`, `styles.css`. Test: `e2e/run.js`.

- [ ] Checks: the canvas keeps its size going into fog and drawing and choosing tools; in the player view only the fog toolbox, "Cubrir todo" and "Destapar todo" are seen over the map; at 1366 x 768, 1000 x 700, 900 x 500 and 360 x 700 no floating control covers another. See them fail, implement, pass, commit.

### Task 5: Closing

- [ ] Tutorial, README, `docs/project.md` (screen and code map), `docs/testing.md` (guide section 15), `docs/pending-checks.md`, `docs/progress.md`, `docs/conversations.md`.
- [ ] Full `npm test`, `npm run test:browser`; screenshots in both themes at 1366, 1000 and 360 px looked at one by one.
- [ ] Independent reviewer; fix what it finds, tests first.
- [ ] Copy the current `.exe` aside, `npm run build:exe`, run a copy with its own data folder, commit. Do not push.
