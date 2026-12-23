# Search, Locate and Accessibility Implementation Plan

**Closed plan.** The step boxes below were not ticked while working; the phase table and `docs/progress.md` are the record of what was done. Later work may have changed what this plan describes.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a search bar that lights up matching characters (by name or property) in the list and on the map, a "locate on the map" action, and an accessibility audit with fixes.

**Architecture:** A pure matcher (`src/model/search.js`) and a tiny search state (`src/ui/search.js`) shared by the characters list and the map; both only change what they show or draw, never the role. Locate is a pure view helper plus `map.locate(id)`.

**Tech Stack:** Vite, Vitest (node environment, no DOM library: UI is checked in headless Chrome with a temporary profile), vanilla JS, Canvas 2D. Zero runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-21-search-locate-design.md` (approved 2026-12-21). Also read `CLAUDE.md` and `docs/progress.md`.

## Phase status

Update this table when a phase is approved by the user. Status values: ☐ pending, ◐ in progress, ✔ approved by the user.

| Phase | Name | Status |
| --- | --- | --- |
| 1 | Search: matcher, bar, list filter, map highlight | ✔ approved by the user |
| 2 | Locate on the map | ✔ approved by the user |
| 3 | Accessibility audit and fixes | ✔ approved by the user |
| 4 | Docs and final check | ✔ approved by the user |

## Execution protocol

1. Mark the phase ◐. Run its tasks in order (implement, review, next).
2. At the end of each phase: write its entry in `docs/progress.md` first (what was built, tests, numbers, "approved by user: no"), then STOP and report to the user in Spanish. Do not start the next phase before the user approves.
3. After approval: set "approved by user: yes", mark the phase ✔, commit, fast-forward `master`. Push only when the user asks.
4. Work on a branch `search-locate` from `master`. Commits end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
5. Browser checks use headless Chrome with a TEMPORARY profile only (`bench/browser/run.js` shows how). Never touch the user's real data or `%LOCALAPPDATA%\friends`; do not build or run the `.exe` (the user asks for it at the end).

## Global Constraints

- Zero runtime dependencies; vanilla JS; UI text in Spanish, code, comments and docs in English.
- The search state is never saved, never part of undo or the autosave, and never changes a role. No `store.commit` from search or locate.
- Map layout and maps of 300 or fewer characters stay identical; the map model must not be rebuilt on a keystroke (only a redraw).
- Search must feel instant at 2500 characters (matching 2500 characters under 20 ms in Node).
- Accessible by keyboard and screen reader; follow the existing look (light and dark themes, `src/styles.css`).
- Do not add features beyond the spec; ask first.

## Review Focus

- Query with only spaces or colons, or accents and capitals (`ÁNGEL`, `Edad:30`): behaves like the plain words.
- Relation words: gender and plural, a type of several words, a one-way relation, a type with value 0.
- A character with no properties, or a property with an empty key or value: no crash, matches only by name or the non-empty part.
- Search active while the role changes (character renamed, deleted, role switched): the list, counter and map stay consistent, and the search resets on role switch.
- Locate on a hidden character or one without a map position: a clear Spanish message, no crash.
- More than 50 matches: ring only, no names; 2500 characters stay responsive.

---

# Phase 1: Search

### Task 1: Matcher

**Files:** Create `src/model/search.js`, `tests/search.test.js`.

**Interfaces:**
- `parseQuery(text): string[]` (lowercase, accents removed, split on whitespace and `:`).
- `matchCharacter(character, words): boolean`.
- `typeWords(role): Set<string>` (stems of the words of every relation type).
- `searchRole(role, text, types = typeWords(role)): null | { ids: Set<string>, relations: Set<string> }` (`relations` holds matching `"from|to"` keys; `null` for an empty query). Rules: the design's "Search rules".

- [ ] Failing tests, then implementation, `npm test`, commit.

### Task 2: Search state, bar and list filter

**Files:**
- Create: `src/ui/search.js`, `tests/searchState.test.js`
- Modify: `index.html` (the bar above `.tabs`), `src/ui/characters.js`, `src/main.js`, `src/styles.css`

**Interfaces:**
- Consumes: `searchRole` (Task 1); `store.getState()`, `store.activeRole()`, `store.revisionOf(id)`, `store.subscribe(fn)`.
- Produces: `createSearch(store)` returning `{ set(text), get(): string, ids(): Set<string> | null, relations(): Set<string> | null, count(): number, subscribe(fn): () => void }`; the role's type words are cached by revision. `ids()` is recomputed only when the query, the active role id or its revision changed (cache key), and the query is reset to `''` when the active role changes. `mountSearch(el, search, { onNext })` renders the bar: an `input type="search"` with `aria-label="Buscar personajes"` and placeholder `Buscar por nombre o propiedad…`, a counter `role="status"` ("12 de 400", empty when no query, "Sin resultados" when 0), Esc clears, Enter calls `onNext()`; above 500 characters the input is applied after a 200 ms pause. Adding a character clears the search.
- `mountCharacters(el, store, { search })`: the list shows only the characters whose id is in `search.ids()` (all when null); the counter line says "12 de 400 personajes" while filtering; a selected character that is filtered out stays selected and its editor stays open.

- [ ] **Step 1: Write the failing tests** for `createSearch` with a fake store (object with `getState`, `activeRole`, `revisionOf`, `subscribe`): `ids()` null for an empty query; matching ids after `set('edad 30')`; `count()`; the cache is reused when nothing changed (spy on the matcher or count calls through a revision that does not move); a changed revision recomputes; switching the active role id resets the query to `''` and notifies subscribers; `subscribe` returns an unsubscribe function.
- [ ] **Step 2: Run** the test: FAIL.
- [ ] **Step 3: Implement** `createSearch` and `mountSearch`. Add the bar container in `index.html` above `.tabs` (inside `#panel`). In `characters.js`, skip rows not in the ids in `renderList` (the row reuse check must compare against the filtered list) and update the counter text. Wire in `main.js` (`createSearch(store)`, `mountSearch`, pass `search` to `mountCharacters`; `onNext` is a no-op until Task 3). Style the bar to match the inputs already in the panel, both themes.
- [ ] **Step 4: Run** `npm test` and `npm run build`; then in headless Chrome (temporary profile) load `realistic-400.json`-like data (generate with `bench/generate.js`: 400 characters with properties `edad`, `magia`) and check: typing `edad 30` filters the list and the counter, Esc clears, editing a character while a search is active keeps the list consistent, switching role clears the search.
- [ ] **Step 5: Commit.**

### Task 3: Map highlight and Enter to next

**Files:**
- Modify: `src/ui/map.js`, `src/main.js`
- Test: extend `tests/mapModel.test.js` only if a pure helper is extracted.

**Interfaces:**
- Consumes: `search.ids()`, `search.subscribe`.
- Produces: `mountMap(el, store, { loading, search })` redraws when the search changes (`scheduleDraw`, never a model rebuild). `drawMap(ctx, model, view, { ..., matchIds, matchRelations })`: with `matchIds` non-null, nodes not in it and every line that is not a matching relation are drawn at `DIM_ALPHA` (also with a selected node, whose labels show only on matching lines); the matches get a ring (a stroke wider than the selected one, in `colors.selected`); with at most 50 matches their names are drawn whatever the zoom; the selected node keeps its outline. The returned object gains `nextMatch()`: moves the view so the next matching node (in model order, wrapping around, after the last one shown) is centered with a minimum scale of 1, and returns false when there is no match. `main.js` passes `onNext: () => map.nextMatch()`.
- The export (`exportCanvas`) never draws the search highlight.

- [ ] **Step 1:** Extract the "is this node dimmed or ringed" decision into a small pure function if that makes it testable; test it (no query, query with matches, selected node plus query).
- [ ] **Step 2:** Implement the drawing, the redraw subscription and `nextMatch` (use `view` math from `src/map/viewport.js`; a new pure `centerOn(view, [wx, wy], [width, height], minScale)` is added in Task 4, so here keep the centering inline and move it in Task 4).
- [ ] **Step 3: Run** `npm test`, `npm run build`; in headless Chrome with a generated 400-character role: generate the map, search `magia`, check by pixel sampling or a screenshot that matches are ringed and the rest dimmed, Enter moves to another match, Esc restores the normal look; with 2500 characters typing a query leaves the page responsive (measure the time of one draw).
- [ ] **Step 4: Commit.**

### Phase 1 gate

Automated: `npm test`, `npm run build`. Manual (user): type `edad 30`, a name, a property key and a value; see the list filtered, the map lit, Enter jumping between matches, Esc clearing.

---

# Phase 2: Locate

### Task 4: Locate on the map

**Files:**
- Modify: `src/map/viewport.js`, `tests/viewport.test.js`, `src/ui/map.js`, `src/ui/characters.js`, `src/main.js`, `src/styles.css`

**Interfaces:**
- Produces: `centerOn(view, [wx, wy], [width, height], minScale = 1): view` in `viewport.js` (world point to the center of the map area, scale at least `minScale`, clamped like `zoomAt`). `map.locate(id): 'ok' | 'hidden' | 'unplaced'` (selects the node, centers it, pulses a ring for about 700 ms with `requestAnimationFrame`, honoring `prefers-reduced-motion` by skipping the pulse; returns `'hidden'` for a character not shown, `'unplaced'` for one with no position). `mountCharacters(el, store, { search, onLocate })`: right click (`contextmenu`) on a row opens a small menu with one item "Localizar en el mapa"; the editor gets a "Localizar" button; both call `onLocate(id)` and show a Spanish message in the status line when the result is `'hidden'` ("Ese personaje está oculto: marca su casilla para verlo en el mapa.") or `'unplaced'` ("Pulsa «Generar mapa» para colocarlo.").
- Menu: `role="menu"` with a `role="menuitem"` button, opens at the pointer (or at the row for the keyboard Menu key / Shift+F10, which also raise `contextmenu`), closes on Esc, click outside, scroll or blur, returns focus to the row, never opens outside the window.

- [ ] **Step 1: Write the failing tests** for `centerOn` (centers the point, keeps a larger scale, raises a smaller one to `minScale`, respects the 0.02 to 8 clamp) in `tests/viewport.test.js`.
- [ ] **Step 2: Run** the tests: FAIL. **Step 3: Implement** `centerOn`, `map.locate`, the menu and the button; replace the inline centering of Task 3 with `centerOn`.
- [ ] **Step 4: Run** `npm test`, `npm run build`; in headless Chrome: generate a map, select a character far from the center, right click the row: the menu opens, "Localizar" centers and zooms on it and pulses; the button does the same; a hidden character and an unplaced one show the messages; Esc closes the menu; with `prefers-reduced-motion` emulated there is no pulse.
- [ ] **Step 5: Commit.**

### Phase 2 gate

Manual (user): in the browser and, at the end with the `.exe`, right click a character in the list and locate it; check that the right click works in the `.exe` (otherwise use the button).

---

# Phase 3: Accessibility audit

### Task 5: Audit and fixes

**Files:**
- Create: `docs/accessibility-audit.md` (short report)
- Modify: whatever the audit finds that is clear and cheap (`index.html`, `src/ui/*.js`, `src/styles.css`)

- [ ] **Step 1: Automated scan.** In a temporary folder OUTSIDE the repo install `axe-core` (`npm install axe-core` there, never in the project) and run it through headless Chrome (temporary profile) on the built page with a role of about 30 characters, in light and dark themes, with the Tutorial, Opciones, the loading overlay, the character editor and the context menu open. Record violations by WCAG criterion.
- [ ] **Step 2: Manual checks by keyboard and by reading the code:** every control reachable and operable with Tab, Enter, Space and Esc; visible focus in both themes; dialogs (tutorial, Opciones) trap focus and return it on close; names and roles of the topbar buttons, the tabs (`aria-selected`, arrow keys), the list rows, the matrix cells and headers, the search bar and counter; contrast of text, dimmed text and the node ring; `prefers-reduced-motion`; the map canvas, which is not operable by keyboard: state what it offers instead (the list and matrix carry the same information; the Localizar button) and whether a text alternative of the map is worth proposing.
- [ ] **Step 3: Write `docs/accessibility-audit.md`** (what was checked, by WCAG 2.2 criterion: pass, fixed, not fixed with the reason and the effort) in at most one page.
- [ ] **Step 4: Fix** the clear and cheap findings (labels, roles, focus order, contrast tokens, focus return). Anything that changes the look noticeably, or is a new feature (for example a keyboard-navigable map), is NOT done: list it in the report and in the phase entry for the user to decide.
- [ ] **Step 5: Run** `npm test`, `npm run build`, repeat the axe scan; commit.

### Phase 3 gate

Manual (user): read the report; try Tab through the app and the right click menu with the keyboard.

---

# Phase 4: Docs and final check

### Task 6: Docs, review, final check

- [ ] **Step 1: Docs.** README: the search bar and "Localizar" in the usage list (one line each). Tutorial (`src/ui/tutorial.js`): one short sentence in "Explorar el mapa" about search and Localizar. `docs/superpowers/specs/2026-12-15-friends-design.md`: one line under "Added after delivery" linking the new design. `CLAUDE.md` Handover: this plan concluded. `docs/progress.md`: final summary with the tests carried out.
- [ ] **Step 2: Final whole-branch review** by a fresh reviewer against the spec (focus: the Review Focus list, no role change from search or locate, no model rebuild per keystroke); fix what it finds in one wave and re-review that wave only.
- [ ] **Step 3: Final check:** `npm test`, `npm run build`, `npm run bench` unchanged for the layout and model (no regression), headless Chrome check with a 2500-character role.

### Phase 4 gate

Manual (user): approve; then the user asks for the `.exe` (build only after asking before touching `%LOCALAPPDATA%\friends`), and for the push to GitHub.

---

## Ideas for later (not part of this plan)

- A keyboard-navigable map or a text description of the map, if the audit recommends it.
- A multi-selection or "select all matches".
