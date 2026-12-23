# Fog of war and player view: design (delivery 3, first part)

Brainstormed with the user on 2026-12-23 and checked by an independent reviewer. **Approved by the user on 2026-12-23.** It details the fog and player view of `2026-12-17-maps-timeline-design.md` and builds on `2026-12-22-maps-design.md`; where they differ, this one wins. Drawing tools, the other part of delivery 3, get their own design afterwards.

Items marked **(call)** were filled in by the designer, not asked for.

## Intent

The user is usually the game master of a tabletop RPG, and the players look at the master's screen at times. The master wants to show a physical map without giving away what the characters have not found yet: cover it, uncover it as they explore, and switch to a view that is safe to show.

## Goals

### Fog

- A separate cover per layer of each map, independent of the layer's background and places. It belongs to the scene.
- A layer starts **uncovered**: existing maps look the same until the master covers them.
- Three ways to remove fog: an eraser brush of adjustable size, a rectangle or a polygon, and one click on a place to reveal its area. **(call)** A pin has no area: it reveals a circle of 100 map units around it.
- The same tools put fog back. "Cubrir todo" and "Destapar todo" act on the active layer.
- **(call)** "Cubrir todo" covers the whole layer however far it extends, not only its background: a map has no fixed size.
- Where a layer is covered, its fog hides that layer and everything under it; layers above are drawn over the fog (user). To show a lower floor, the master uncovers or hides the one above. Hidden layers put no fog. **(call)** A faded layer's fog is as opaque as any other.
- The master sees fog as a translucent shade and everything under it. In the player view it is opaque.
- Each brush stroke, shape, click or "todo" button is one undo step.
- Everything also works by keyboard, as drawing places does (arrows and Enter). Pointer events only.
- A new scene, and a duplicated one, start with the fog of the scene they copy.

### Applying to later scenes

- Fog is applied only on request, to **one layer or a whole map**, and only to the scenes after the one on screen.
- It **adds** what is uncovered here to what is uncovered there; it never covers anything again.
- A layer with no fog here is skipped: applying never uncovers a whole layer elsewhere by accident (user).
- **(call)** It never asks, since no cover is removed beyond what was uncovered here; one apply is one undo step.
- **(call)** "Aplicar mapa/capa/lugar a las siguientes" keeps doing what it does today and does not touch fog.

### Player view

- A button on the maps tab. It hides the master's panels and shows the current map with opaque fog. It is left with a button or Esc. It is never saved: the app always opens in the master's view.
- In it the master can move and zoom the map, change map and scene, choose the layer the fog tools act on, show or hide layers (saved, as in "Capas"), and uncover or cover fog. Characters, groups and places cannot be edited.
- "Deshacer" there, Ctrl+Z included, reverts only the fog changes made since the view was entered (user). It never reaches earlier edits, and layer visibility is not part of it.
- **(call)** "Exportar PNG" is not offered in the player view. In the master's view it exports as today, without fog.
- **(call)** Its bar shows no character or place names and no scene names or labels: scenes are changed with previous and next only. Map and layer names are shown, since they are needed to choose.
- Shown, only where not covered (by their own layer or one above): backgrounds and places of visible layers, place names, characters (circle and name), groups, zone counters, statuses.
- **(call)** A character or group is shown if the point where it stands is uncovered. A place is clipped by the fog, name included.
- Never shown: the panels, the matrix, character properties, "Ver cambios" rings, search highlights, selection.
- Relations: only with the checkbox **"Mostrar relaciones a los jugadores"** (**(call)** off every time the view is entered; never saved), then only those the map already draws with "Ver todas las relaciones" or "Mostrar siempre sus relaciones", and never to or from someone the players cannot see. **(call)** The lines of the character selected with "Ver relaciones" are not shown.
- **(call)** Groups and zone counters count only the members the players can see, and do not say that there are others. A group shows its name while at least one member is visible; to hide it, hide them all.
- **(call)** Whether a zone shows a counter is decided as in the master's view; the counter appears if its own point is uncovered and counts only visible members.
- **(call)** Characters hidden with the map's "Ocultar personajes" are not shown here either.

### "Oculto para jugadores"

- A checkbox on each place, character and status; it belongs to the scene. The master still sees them, faded.
- **(call)** On a status it applies to that status of that character. A hidden "Muerto" shows the character to players as alive.
- **(call)** A hidden character is hidden on every map in that scene.
- **(call)** Hiding a place hides its shape and name, not the characters in it. A counter of a hidden place shows only the number.
- **(call)** "Aplicar … a las siguientes" takes the mark along with a place it adds or overwrites. A difference in the mark alone is not a conflict, and scenes that already have the place keep their own. Characters and statuses are marked scene by scene.
- **(call)** It affects the player view only, never the relation map, the matrix or the list.

## Non-goals

No drawing tools (next design). No second window or separate screen for players. No automatic uncovering when a character moves. No line of sight or light. No fog on the relation map. No phone layout.

## Anti-goals

- Anything covered or marked hidden appearing in the player view, even for one frame while switching.
- Fog or secrets lost by saving, loading, or opening a file.

## Constraints

- `CLAUDE.md` rules: zero runtime dependencies, one `index.html` that works from `file://`, Spanish UI, English code and docs, no extra features.
- **Do not change approved behavior without the user's authorization**: the plan lists what it modifies.
- Never lose user data: files of versions 1 to 3 and the current autosave keep loading. A build without fog must not silently drop it from a file or an autosave, so this takes a new file version, as maps did.
- Switching scenes under 100 ms with about 100 characters and 150 scenes; moving the map stays fluid on a heavily explored layer.
- The file and the autosave do not repeat fog that has not changed between scenes.

## Approaches (chosen 2026-12-23)

- **A (chosen): fog as the list of what was done** (cover or reveal, with its shape or stroke), replayed to draw it. Very small, sharp at any zoom, simple to undo and to apply to other scenes. Risk: thousands of strokes on one layer could slow drawing; **measure it in the first phase, before building the screen**, and cache the drawn mask if needed.
- **B: a picture per layer and scene.** Drawing speed never changes, but it is heavy with many scenes and swells the autosave and the files.
- **C: a grid of covered cells.** Simplest and light, but stair-shaped edges that do not suit free shapes.

## Left to the builder

How the list of actions is kept and how "adds what is uncovered" is expressed in it; how strokes are simplified; the brush sizes and colors; the layout of the player bar; the split into phases, each stopping for the user's review and logged in `docs/progress.md`.

## Decided after the build (user, 2026-12-23)

- A layer hidden and shown again from the player view gets back the state it had ("Atenuada" stays so).
- A layer keeps its fog after being deleted, also in the file: brought back to that scene, it is never uncovered by that.
- "Exportar PNG": to be exactly as the view is configured; whether that includes the fog is still being asked.
