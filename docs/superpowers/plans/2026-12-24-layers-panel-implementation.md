# Maps and layers panel: work plan

**Spec:** `docs/superpowers/specs/2026-12-24-layers-panel-design.md` (approved), on branch `layers`. On your go it is committed with a copy of this plan in `docs/superpowers/plans/`.

**How we work:** I implement in this session, tests first for the logic. I stop after each phase for your review, record it in `docs/progress.md` and commit once you approve. One independent reviewer at the end. No new dependencies. Merge and push only when you ask.

## Phase 1: data (no screen change)

- Layer opacity (10 to 100 %) in each map's view, next to hidden; "faded" is read as 35 %, in files and in the autosave.
- File format 7; versions 1 to 6 still load.
- `moveMap` in `src/model/maps.js`, undoable and redoable.
- Board, player view and PNG use the opacity. The "Capas" window keeps working until Phase 2.
- Tests: old files and autosaves, hostile values, map order with undo and redo, random campaigns.

## Phase 2: the panel replaces "Capas"

- New `src/ui/layersPanel.js`: maps and layers, active layer, eye, opacity slider, ▲ ▼, "⋯" actions, "Añadir capa", "Nuevo mapa".
- Dropdown or fixed: "Fijar" / "Soltar", "Opciones", the "Capas" button, "Ver" > "Panel de capas"; below 900 px it goes under the map.
- "Mapas" > "Capas…" and "Nueva capa…" open it on that layer. `src/ui/layers.js` is removed.
- Browser checks for every action, keyboard, both modes, 1366 and 360 px.

## Phase 3: dragging with the mouse

- Drag layers within their map, and maps among themselves; ▲ ▼ remain for the keyboard. Browser checks.

## Phase 4: texts and closing

- Tutorial, README, `docs/project.md`, test guide and `docs/pending-checks.md`.
- Screenshots in both themes, accessibility scan, independent review and its fixes, `.exe` rebuilt for you to try.
- Design and plan move into `docs/history.md`.

## Watch closely

- One drag of the slider must not redraw the panel under the pointer or save dozens of times.
- A map or layer removed (undo, scene change) while its "⋯" menu is open or it is being dragged must not be acted on.
- The player view must never show the panel, nor show a hidden layer by opening or closing it.
- With the panel fixed at 1366 px wide the toolbar over the map may take a second line; the map must not jump when selecting.
- A list opened in an older `.exe` after saving with this one will not load: save your lists before trying it.
