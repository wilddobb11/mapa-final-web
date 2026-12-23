# Friends: physical maps and timeline — design

Date: 2026-12-17, **revised with the user on 2026-12-22 (only the drawing tools are still a draft; the rest was detailed and built from its own designs)**. Builds on `docs/superpowers/specs/2026-12-15-friends-design.md`; the optimization and the search/locate projects it follows are complete. The plan for the drawing tools is not written yet: design them first, then write it under `docs/superpowers/plans/` and agree it with the user before any code.

**Delivery 1 (timeline and statuses) is designed in `2026-12-22-timeline-design.md` (approved; plan `docs/superpowers/plans/2026-12-22-timeline-implementation.md`); where the two differ, that one wins.** Delivery 2 (maps) is detailed in `2026-12-22-maps-design.md`, which wins where they differ. Fog of war and player view are detailed in `2026-12-23-fog-design.md`, which wins where they differ. The drawing tools are detailed in `2026-12-23-drawing-design.md` (waiting for approval).

**Do not change already implemented, approved behavior without the user's authorization** (2026-12-22): the plan must list what existing behavior and files it modifies.

## Intent

The user (often the game master of a tabletop RPG) wants to see **where** the characters are and **how their relations change over time**. Example: on day 1, A and B are friends in the square; on day 2 they are enemies.

Two additions to each role:

- **Physical maps**: simple 2D maps with marked places, on which the same characters of the role are placed.
- **Timeline**: ordered scenes. At each scene the matrix, the relation map and every physical map show the state of that moment.

## Goals

### Physical maps

- A role has **several maps** (for example "Ciudad 1", "Casa"), shown in their own tab. Each map has a name.
- Each map has **layers, and each layer is a level** (streets, buildings, underground). Layers can be shown overlaid, faded (opacity) or hidden. Work goes to the **active layer**. Markers and characters belong to a layer and follow its visibility.
- A layer's background is an optional PNG, or the user's own drawing with **basic drawing tools** (no need for other apps). The app does not interpret drawings: only the app's markers tell it where a character is.
- **Drawing tools** (agreed 2026-12-22), on the active layer: freehand brush (color, width), straight line, rectangle, circle and polygon (outline or filled), layer background color, text, eraser, undo, optional guide grid. A stroke or shape can be selected later to move or delete it whole. No textures, object stamps, editable curves or flood fill.
- 2D, seen from above. No 3D.
- Places are marked with three tools:
  - **Polygon**: click point by point, close, give a name and a color.
  - **Rectangle or circle**: drag to create.
  - **Pin**: a named point for a small place.
- Places can be moved, renamed, reshaped, recolored and deleted. They are stored as shapes, not as an image.
- Nesting is deduced from geometry: a place inside another belongs to it. When places overlap, the smallest one wins.
- The app deduces in which place each character is from where it stands, and labels it (for example "ubicación: taberna", including when the place is a pin).
- Characters are drawn as a circle with their color and name, like on the relation map.
- Dropping a character in a zone puts it in the next free cell of a grid fitted to that zone. When the zone is full, it shows a counter ("Sala (40)"); pressing it shows the list.
- Characters not placed on any map are not shown on any map. They are simply not important at that moment.
- Each map has its own hidden-characters control. It is a view setting and does not depend on the timeline.
- Each map can be exported to PNG (minor priority).
- **Search and "Localizar" also work on physical maps** (user, 2026-12-22): the search highlights characters there, and "Localizar" switches to the map and layer where the character is and centres on it.
- A background PNG may be up to 20 MB and is reduced automatically to 4096 px per side (user, 2026-12-22).
- **Relations on a map** (colored as on the relation map, characters of visible layers only):
  - Clicking a character offers **Ver relaciones** (only its lines) and **Iniciar grupo**.
  - Checkbox **"Ver todas las relaciones"**: every line.
  - Per character checkbox **"Mostrar siempre sus relaciones"**, independent of the general one.
  - The checkboxes are view settings: they stay when the scene changes.
- **Fog of war**: a separate cover per layer, apart from its drawings (drawing tools never change it). Its state belongs to the scene. The master chooses freely among three ways to remove it: an eraser brush (adjustable size), rectangles or polygons, and one click on a marker to reveal its area. The same tools can **put fog back** (mistakes, custom shapes), and there are "Cubrir todo" and "Destapar todo" for the active layer.
- **"Vista de jugadores"** (the players look at the master's screen at times): a button that hides the unrevealed areas completely and hides the master's panels. Relation lines are shown there only if the separate checkbox "Mostrar relaciones a los jugadores" (off at start) is on, then only those checked, and never to someone under fog.
  - Shown, only in revealed areas: drawings and backgrounds of visible layers, characters (circle and name), markers with their names, statuses. Never shown: the panels, the matrix, character properties, relations (except as above).
  - Checkbox **"Oculto para jugadores"** on each marker, character and status; the master still sees them, faded. **my call:** it belongs to the scene.
- **Groups**: one circle that stands for several characters, with name and member count ("Guardias (12)"). Members are added by dragging them onto the group or by picking them from a list. Moving the group moves everyone; pressing it shows the members, and a member can be taken out. A character is in at most one group. Groups exist only on physical maps (not on the relation map) and are temporary: they only move people together.

### Timeline

- **One timeline per role**, shared by the matrix, the relation map and all physical maps, and visible on every screen. Choosing a scene shows everything at that moment.
- Time is a list of **scenes in order**, each with a name and a free label ("Día 1 mañana", "Día 1 tarde").
- **Each scene is a complete, independent page.** Editing changes only the scene on screen: nothing carries over to other scenes.
- Scenes can be added, **duplicated**, renamed, deleted and **moved**. A new scene starts as a copy of the current one. Moving or deleting a scene leaves every other scene untouched (the master's responsibility, like moving a page in a book).
- What belongs to a scene: the map itself (layers, backgrounds, drawings, markers), character positions (map, layer and point, or unplaced), relations (value and type), groups, statuses and fog.
- **Map changes only** (drawings, backgrounds, markers, layers) have an option **"Aplicar a las escenas siguientes"** (2026-12-22). Nothing else carries over. It touches only the element applied and is undoable; for each later scene where that element is already different, the app **asks** whether to overwrite or keep it (**my call:** the question offers "do the same for the rest"). **It ships in delivery 2** (user, 2026-12-22; it was in delivery 3): without it, a place added after several scenes exist would have to be drawn again in each one. In delivery 2 it covers backgrounds, markers and layers; delivery 3 extends it to drawings.
  - It runs **only on request** (a button on what was changed), never on its own or as a mode (user, 2026-12-22).
  - It can apply **one place, a whole layer (background and places) or a whole map** (user, 2026-12-22).
- Characters (name, color, properties) are common to all scenes; adding or deleting one applies to the whole role.
- Navigation: a **slider**, a **scene list** and **previous / next buttons**, all three available.
- Existing roles: their current matrix becomes scene 1. New roles start blank (no characters, one empty scene) with the tutorial.
- The example role includes a map and a few scenes, to try things out.
- Relation map: nodes do not move when changing scenes; only the lines change (color and thickness). "Generar mapa" relays them out for the current scene, as today.
- **"Ver cambios"** toggle: highlights what differs from the previous scene in the current order: matrix cells, relation-map lines, and characters that moved or changed status on physical maps. An **options tab** sets what is highlighted in each view.

### Character statuses

- Each role has its own list of statuses: name, color and a short symbol (an emoji or a letter), for example "Enfermo 🤒", "Herido 🩹", "Prisionero ⛓".
- A status is set on a character in a scene; new scenes copy it until removed there.
- A character can have several statuses at once; their symbols are shown side by side next to the name in the matrix, the relation map and the physical maps.
- **"Muerto"** exists in every role from the start and also draws the character in gray with a cross (✝). Removing it in a scene "revives" the character in that scene.
- Dead characters keep their relations, which can still be edited.

## Non-goals

- No recognition of drawings; no advanced drawing (only basic tools).
- No 3D.
- No automatic propagation of a change to other scenes (only the explicit map option above).
- No groups on the relation map, no characters in two groups, no permanent groups.
- No status lists shared between roles.
- No phone layout yet (still "PC first, nothing may block the phone": pointer events only).

## Constraints

- `CLAUDE.md` rules: zero runtime dependencies, single `index.html` that works from `file://`, Spanish UI, English code and docs, no extra features without asking.
- Must stay within the performance budget of the optimization design with 1000 characters. Scene switching: the timeline design sets the target (under 100 ms up to about 100 characters and 150 scenes); it replaces the earlier figure of 1000 characters and 200 scenes.
- Never lose user data. Files of version 1 must keep loading; existing autosaved roles are converted on load, keeping the old copy until the new one is written.

## Data model

Stays in `src/model`, pure and unit-tested, like today.

Role level: characters (name, color, properties, visibility checkbox), the list of maps, status definitions, per-map hidden characters, relation-map view settings and node positions (`role.positions`).

Scene level: see "Timeline".

**my call:** each scene behaves as a full snapshot; storage may share unchanged data between scenes to stay small (a dense role copied per scene would be too large), without that ever being visible. Autosave already runs in IndexedDB; delivery 1 changes it to write only changed scenes (authorized). Storing images apart from the role would be a new addition to it: measure first and ask the user.

Undo: the existing journal of edits. Adding, duplicating, moving and deleting scenes are undoable.

Geometry helpers (point in polygon, area, containing place, grid inside a zone) are pure functions with tests.

## File format

Version 2 of `matriz-relaciones`, defined in the delivery 1 plan (scenes, sparse relation tables, statuses; version 1 still loads). Deliveries 2 and 3 add maps, layers, markers, groups, drawings and fog; backgrounds are stored inside the file, which stays one `.json` per role. Version 2 is already what delivery 1 writes: whether deliveries 2 and 3 need a new version number is to be decided when they are designed.

**my call (2026-12-22):** delivery 2 writes a new version number. The delivery 1 build accepts version 2 and ignores fields it does not know, so it would open a file with maps and drop them on the next save. Versions 1 and 2 keep loading.

## Code structure

Follows the current split: pure logic in `src/model`, `src/layout`, `src/map`, unit-tested; a thin DOM layer in `src/ui`.

```
src/model/timeline.js   independent scenes: create, duplicate, move, delete
src/model/places.js     maps and zones, geometry, containing place
src/model/statuses.js   status definitions, "Muerto"
src/model/fileFormat.js version 2 + reading version 1
src/layout/grid.js      grid placement inside a zone, overflow count
src/ui/places.js        physical map canvas: zones, characters, groups, click menu, PNG export
src/ui/timeline.js      slider, scene list, previous/next
src/ui/statuses.js      status editor
src/ui/options.js       "Ver cambios" options tab
src/ui/matrix.js, map.js, characters.js   follow the current scene, show statuses and changes
src/ui/tutorial.js      new steps for maps, scenes and statuses
tests/*.test.js         one per logic module
```

Names may change in the plan; keep the split.

## Approaches (delivery 1, chosen 2026-12-22)

- **A (chosen):** every scene is a complete, independent copy; the scene on screen behaves like today's role, so matrix, map, search and undo barely change; unchanged tables are shared between scenes.
- **B (fallback if measurements fail):** a common base plus differences per scene: small, but more logic and a fault in the base reaches every scene.
- **C (rejected):** share relations row by row: rewrites how relations are kept across the app.

**Authorized by the user (2026-12-22):** change the autosave so each scene is stored separately and only changed scenes are written. **Measure in the first phase** with a generated campaign of 300 characters and 150 scenes, before building the screen, and report the numbers. The file format must not repeat unchanged data and must not depend on how scenes are kept internally.

## Suggested phases

The plan must follow the existing execution protocol (stop after each phase for the user's review, log in `docs/progress.md`).

**Agreed (2026-12-22):** three deliveries, each with its own plan: (1) timeline and statuses; (2) maps with layers, PNG backgrounds, markers, characters, relations, groups and "Aplicar a las escenas siguientes" (moved here from delivery 3 on 2026-12-22); (3) drawing tools, fog of war and player view. Delivery 1 is built first; deliveries 2 and 3 start in a new chat.

## Decisions

From the user: the Goals and Non-goals above (2026-12-17 and 2026-12-22). The missions design (`2026-12-19-missions-design.md`) must be reviewed against independent scenes before planning it.

**my call** (to confirm with the user): data model, file format v2 details, code structure, characters outside any zone keep a free position.

Tabs "Relaciones" and "Mapas": built with these names.

## Open questions

None on what gets built.

**my call:** a group belongs to one layer; moving it moves all its members, and adding a character from another layer brings that character to the group's layer.

## Status

Delivery 1: designed, approved and built (2026-12-22; state in `docs/progress.md`). Delivery 2: built from `2026-12-22-maps-design.md` (file format version 3, tabs "Relaciones" and "Mapas"; state in `docs/progress.md`); the file format, code structure and tab names above are superseded by it. Delivery 3: fog and player view designed and approved on 2026-12-23 (`2026-12-23-fog-design.md`); drawing tools still to be designed.
