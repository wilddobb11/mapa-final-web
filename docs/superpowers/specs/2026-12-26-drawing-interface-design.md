# Drawing interface - design

Date: 2026-12-26. Status: approved by the user (2026-12-26). Part 4 of 4. Settled with the evaluation, approved with the plan (2026-12-26).

## Intent

It must be obvious that a drawing or fog mode is on and how to leave it, and tools and sizes must be quick to change.

## Goals

- A frame and a heading that show the mode, with a visible exit.
- A toolbox of small icon buttons.
- A size slider for brush and eraser.

## Non-goals

New tools, changes to how drawings are stored, shortcuts per tool, a redesign of the fog tools.

## Approaches

A) Vertical toolbox at the left of the map, as in drawing programs. B) Small buttons in the current top bar: covers nothing, but looks too much like normal mode. The user chose **A**.

## Behavior

- **Drawing and fog modes:** a colored frame around the map and a strip "Modo dibujo" or "Modo niebla" with "Salir (Esc)". It replaces "Listo". Esc first cancels what is in progress or lets go of the tool, then leaves the mode: as today in drawing, new in fog (user, 2026-12-26). The frame and the strip are never shown in the player view.
- **Toolbox (drawing):** the nine current tools as icons, each with its name as tooltip and accessible name, then color and size. The chosen tool is clearly marked.
- **Size:** a slider with a preview of the thickness. Brush and shapes, eraser and text each remember their own, until the app closes, as tool settings do today.
- **Small top row:** layer, background, "Sin fondo", fill, grid and map selector.
- The color box of part 1 is hidden in both modes.
- "Borrar trazo" keeps floating over the map with a selection.

## Calls of Claude, to check

- The fog tools stay in their current bar; the mode only gains the frame and the strip.
- Slider ranges include today's three sizes: brush 1 to 60, eraser 5 to 100, text 10 to 96.
- The toolbox always has two columns, since one does not fit at 1366 x 768, and scrolls on a low window.
- The strip and the toolbox float over the map, at the top left, so that opening them moves nothing.
- The preview of the size is a sample at the center of the map while the slider moves, as thick as the stroke will be at that zoom, with a number beside the slider.
- The frame is blue for drawing and orange for fog. "Niebla" stays pressed in its bar, as before; only "Listo" goes away.

## How (builder)

Icons are inline SVG made for the app (no dependency). Mostly `ui/drawTools.js` and `styles.css`; the frame and strip in a small shared file used by both modes. Stored marks already hold any width, so the file format does not change.
