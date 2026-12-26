# Drawing interface: work plan (part 4 of 4)

Spec: [2026-12-26-drawing-interface-design.md](../specs/2026-12-26-drawing-interface-design.md). Approved by the user (2026-12-26), with the five points below. New branch `draw-interface`, from `master`.
Each phase is tests first, gets an entry in `docs/progress.md`, stops for the user's review and is committed when approved. Implemented inline, with one reviewer subagent at the end. No new dependencies, UI in Spanish, nothing pushed unless asked. Drawings, files and autosave do not change.

## What the evaluation settles in the design (approved)

1. **The toolbox always has two columns.** At 1366 x 768 the map is about 500 px high: nine buttons in one column, with color and size, need about 550. One arrangement for every window, and it scrolls on a lower one.
2. **The strip and the toolbox float over the map**, at the top left (free in both modes, since the color box hides), so opening them moves nothing. Today "Dibujar" takes 81 px of map: a second line of bar (52) and the help line (29). The bar goes back to one line; the help line stays.
3. **The preview of the size shows on the map**: while the slider moves, a sample at the center, as thick as it will be at the current zoom, and a number beside the slider. A box in the toolbox cannot show an eraser 200 units wide.
4. **Two colors:** blue frame for drawing, orange for fog.
5. **"Niebla" keeps its button pressed in its bar**, as today, besides the exit of the strip. Only "Listo" goes away.

Found on the way: the Esc that leaves the player view must not also leave the fog mode the master had on before; it gets its own test. Any width up to 1000 is already valid in stored drawings. Rubbing out with radius 100 over 1000 marks took no longer than with 25 (under 40 ms on a trial stroke).

## Phase 1: the frame, the strip and Esc, in both modes

Files: create `src/ui/modeFrame.js`; modify `src/ui/places.js`, `src/ui/drawTools.js`, `src/styles.css`, `e2e/run.js`.

- [x] Write the five points above in the design.
- [x] Browser checks, seen failing first: strip and frame show in each mode with its name, and in neither without it; "Salir (Esc)" leaves and the focus goes to the button of the mode; the player view shows neither, entered from drawing or from fog; leaving it with Esc returns to the fog mode with its frame, and one more Esc leaves that.
- [x] `createModeFrame({ leave })` -> `{ el, set(mode) }`, `mode` being `'draw'`, `'fog'` or `null`: strip "Modo dibujo" / "Modo niebla" with the button "Salir (Esc)". The frame is a border over the map that takes no clicks.
- [x] Fog: Esc cancels what is in progress, then lets go of the tool, then leaves. A held Esc never goes from one to the next. Drawing: as today. An Esc used by a menu, dialog or panel leaves nothing.
- [x] "Listo" goes away; the checks that used it use the strip.
- [x] `npm test`, all browser groups, screenshots in both themes and at 360 px. Entry; stop.

## Phase 2: the toolbox and the size

Files: create `src/ui/drawToolbox.js` (icons, buttons, color, size); modify `src/ui/drawTools.js`, `src/ui/places.js`, `src/styles.css`, `e2e/run.js`; create `tests/drawToolbox.test.js`.

- [x] Failing tests of the size: `createSizes()` keeps one value for brush and shapes, one for the eraser and one for text; ranges 1-60, 5-100 and 10-96; they start at today's middle ones (8, 25 and 28); a value out of range is brought inside.
- [x] Browser checks, seen failing first: the nine tools by name and tooltip, the chosen one marked; a stroke drawn with the slider at 1 and at 60 has that thickness; the eraser and the text use theirs; each remembers its own on changing tools and on leaving and entering the mode.
- [x] Nine inline SVG icons in the color of the text. Buttons of 44 px, each with its tooltip and accessible name.
- [x] Color and slider under the tools. "Mover" and "Seleccionar" turn the slider off.
- [x] The sample on the map while the slider moves, by mouse or arrows; it goes away by itself and never gets into the drawing or the image.
- [x] The bar keeps map selector, layer, background, "Sin fondo", "Relleno" and "Cuadrícula", on one line at 1366 px.
- [x] "Borrar trazo" moves to the right of the toolbox. A check that nothing covers anything at 1366 x 768, with the layers panel fixed at 1366 and 1100, in a low window (450 px) and at 360 px.
- [x] Drawing that starts next to the toolbox and passes under it goes on without a cut.
- [x] By keyboard: Tab goes through the toolbox, choosing a tool returns the focus to the map, and the arrows on the slider do not move the map.
- [x] Tests, screenshots in both themes, entry, stop.

## Phase 3: closing

- [ ] Adjust icons, colors and order with the user, if they ask after trying it.
- [ ] Tutorial, README, `docs/project.md` (code map included), test guide (section 5 corrected, new section 14), `pending-checks.md`, `testing.md`, `conversations.md`.
- [ ] One reviewer subagent over the whole branch; fix what matters, tests first.
- [ ] `.exe` and desktop zip rebuilt; the page inside checked against `dist/index.html`.
- [ ] Entry, stop. After approval: commit, archive the design and this plan in `history.md`, `master` when the user says so.

## Review focus

Esc with a menu, a dialog or the layers panel open; the player view entered from each mode; changing list, map or tab with a mode on; the working layer hidden; low and narrow windows; undo while drawing.
