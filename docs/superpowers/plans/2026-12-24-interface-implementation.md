# Interface plan: menu bar and redo

**Spec:** `docs/superpowers/specs/2026-12-24-interface-design.md`. Branch `interface`. Approved by the user on 2026-12-24.

**Your answers (2026-12-24), written into the spec before Phase 1:** Ctrl+S and a visible "Guardar" button; ↶ ↷ stay visible; the "Mapa" menu is called "Mapas"; the left panel is made more compact, without moving anything.

**How we work:** I implement in this session, tests first for the logic. I stop after each phase for your review, record it in `docs/progress.md` and commit once you approve. One independent reviewer at the end. No new dependencies. Merge and push only when you ask.

## Phase 1: redo (logic only, no screen)

- `revert(role, entries)` in `src/model/journal.js` also returns the opposite step, for every kind of entry.
- `src/model/store.js` gains `redo()` and `canRedo()` with a second stack of 60; a new edit or a list change empties it.
- Tests: each kind of step there and back, creating and deleting scenes, the player view limit, random campaigns that also redo.

## Phase 2: top row and menu bar

- New `src/ui/menuBar.js`: titled groups, ticks, disabled items, mouse and keyboard (WAI-ARIA menu bar).
- One row: title, "Archivo", "Editar", "Ayuda", "Guardar", ↶ ↷, list selector. The unsaved notice stays below the title.
- "Modo oscuro" moves into "Opciones"; Ctrl+S, Ctrl+Y and Ctrl+Shift+Z added.
- Ctrl+S saves even while typing (the field is applied first); with a dialog open it does nothing.
- Left panel: lower rows and tighter spacing, so all 8 example characters show at 1366 x 768.
- Browser checks updated to use the menus, plus new ones for the menu keyboard and redo.

## Phase 3: "Ver", "Mapas" and the bars over the maps

- Both new menus, acting on the tab on screen or opening "Mapas" first.
- "Mapas" keeps one row: map selector, place tools, "Niebla", "Dibujar". Selection bars appear only when needed.
- Zoom floats at the bottom right on both tabs.
- "Rehacer" in the player view; nothing else of the master's menus is reachable there.
- Browser checks for every moved action, at 1366 x 768 and at 360 px wide.

## Phase 4: texts and closing

- Tutorial, README and `docs/project.md` name the new places.
- Screenshots of every screen in both themes, accessibility scan of the menus, independent review and its fixes.
- `.exe` rebuilt. You try it; unchecked items go to `docs/pending-checks.md`.
- Finished design and plan move into `docs/history.md`.

## Watch closely

- Redoing a scene deletion must leave a scene that exists on screen.
- Redo in the player view must never reach what was undone before entering it.
- Ctrl+Y while typing or with a dialog open must not change the list.
- Ctrl+S in the player view must do nothing: its file name prompt would show the list name to the players.
- An open menu when the data or scene changes must not act on something that is gone.
- On a narrow window menus must not fall outside the screen.
