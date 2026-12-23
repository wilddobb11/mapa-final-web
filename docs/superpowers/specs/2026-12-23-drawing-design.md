# Drawing tools: design (delivery 3, second part)

Brainstormed with the user on 2026-12-23. **Approved by the user on 2026-12-23.** Plan: `../plans/2026-12-23-drawing-implementation.md`. It details the drawing tools of `2026-12-17-maps-timeline-design.md` and builds on `2026-12-22-maps-design.md` and `2026-12-23-fog-design.md`; where they differ, this one wins.

Items marked **(call)** were filled in by the designer, not asked for.

## Intent

The master wants to make a whole map by hand inside the app, layer by layer, without any other program. Drawing is preparation: it happens before the session, and the players only see the result. While drawing, the pointer only draws; leaving must give back everything else at once.

## Goals

### Drawing mode

- A button **"Dibujar"** on the maps tab, next to "Niebla", swaps the place and relation bars for the drawing bar. **"Listo"** or Esc leaves. **(call)** Esc first drops a shape, text or selection in progress; the next one leaves. "Dibujar" and "Niebla" are never on together.
- While it is on, the pointer acts only on the drawing: characters, groups and places are not moved, selected or edited. The tabs, the map chooser, "Capas", zoom and the scene bar keep working.
- The bar: the tools, color, width, "Relleno", "Cuadrícula", the layer's background color, a chooser of the active layer, and "Listo".
- **(call)** Going to the relation tab or to the player view leaves the mode. Entering again keeps the last tool, color, width and fill, until the app is closed.
- **(call)** A "Mover" tool drags the view, as in the fog bar.

### Tools

All act on the active layer.

- **Brush** (freehand), **line**, **rectangle**, **circle** and **polygon**, with a color and a width. Rectangle, circle and polygon are outlined or filled.
- **Text:** click, type, confirm. **(call)** A few sizes; to change the words, delete it and write it again.
- **Eraser**, of adjustable width: it rubs out what it passes over, like on paper (user). It reaches only the drawing: never the background color, the background image, places, characters or fog. **(call)** What is rubbed out belongs to what was there: moving an element keeps its gaps, and later strokes are not affected.
- **Select:** click a stroke, shape or text to move it or delete it whole. **(call)** No resizing or recoloring.
- **Background color** of the layer, or **"Sin fondo"** (user), the default: with no color and no image the layer is transparent, and its lines lie over the layers below. **(call)** A color covers the whole layer however far it extends, so it hides the layers below; a map has no fixed size.
- **Guide grid**, optional. **(call)** A help while drawing only: no snapping, not saved with the list, not shown to players, not exported.
- Each stroke, shape, text, erase, move, delete and background change is one undo step, in the same history as the rest (button and Ctrl+Z).
- Everything also works by keyboard, as places and fog do. Pointer events only.
- **(call)** A hidden layer cannot be drawn on; a message says so.

### Layers, scenes, apply

- Each layer has its own drawing, shown, faded or hidden with the layer. From the bottom: background color, background image, drawing, places. Characters are above, as today; fog covers the drawing like the rest of the layer.
- The drawing belongs to the scene. A new or duplicated scene starts with the drawing of the scene it copies. Editing changes only the scene on screen.
- "Aplicar capa / mapa a las siguientes" take the drawing and the background color along. **(call)** A layer's drawing is one thing for this: a scene without it gets it; a scene with a different one is asked about, once, to overwrite or keep. No new button.
- Deleting a layer or a map deletes its drawing; undo restores it.

### Seeing and exporting

- The player view shows the drawing and background color of visible layers, under the same fog. No drawing tools there.
- "Exportar PNG" and "Ajustar" take the drawing into account.
- **(call)** Colors are drawn as chosen, in both themes. The default ink is a middle tone that reads on light and dark.

## Non-goals

Textures, object stamps, editable curves, flood fill (from the draft). Drawing during play or in the player view. "Oculto para jugadores" on drawings (fog covers secrets). Recognizing what is drawn: the app still learns where a character is only from places. No phone layout.

## Anti-goals

- A click while drawing moving a character or a place.
- A drawing lost by saving, loading, applying or opening a file.
- Anything under fog showing in the player view.

## Constraints

- `CLAUDE.md`: zero runtime dependencies, one `index.html` that works from `file://`, Spanish UI, English code and docs, no extra features.
- **Do not change approved behavior without the user's authorization.** What this changes: a new button and bar on the maps tab; "Aplicar capa / mapa" also carry drawings; export and "Ajustar" count them; a new file version and autosave version, which older builds cannot open. Files of versions 1 to 4 and the current autosave keep loading.
- Switching scenes under 100 ms with about 100 characters and 150 scenes; moving the map stays fluid on a heavily drawn layer.
- The file and the autosave do not repeat a drawing that has not changed between scenes.

## Approaches

Screen (chosen by the user):

- **A (chosen): a drawing mode like "Niebla".** Clear about what the pointer does and takes no room from the map; one click to get back.
- **B: all tools always visible.** No entering or leaving, but the bars would leave the map very small.
- **C: a floating palette.** Quick to switch, but covers part of the map and fits color and width badly.

Storage **(call)**:

- **A (chosen): the list of what was drawn**, replayed to paint it, as fog is. Small, sharp at any zoom, needed to select and move things. Risk: a very busy layer paints slowly; measure first and cache the painted layer.
- **B: a picture per layer and scene.** Constant speed, but heavy with many scenes, and nothing can be selected afterwards.

## Phases

Stop after each for the user's review and log it in `docs/progress.md`.

1. Model, file, autosave and painting cache (no screen), then **measure** a heavily drawn campaign.
2. Drawing mode: brush, line, shapes, eraser, background color, undo; shown in the player view and the export.
3. Select, text and grid.
4. "Aplicar … a las siguientes".
5. Example, tutorial, README, final review.

## Left to the builder

How actions are kept and strokes simplified; the colors, widths and text sizes offered; the look of the bar and of the selection.
