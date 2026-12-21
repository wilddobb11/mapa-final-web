# Friends: physical maps and timeline — design

Date: 2026-12-17. Order of work (decided 2026-12-21): the search, locate and accessibility plan (`docs/superpowers/plans/2026-12-21-search-locate-implementation.md`, approved, not started) comes before this one. Builds on `docs/superpowers/specs/2026-12-15-friends-design.md` and requires `docs/superpowers/specs/2026-12-17-optimization-design.md` to be done first. The implementation plan is not written yet: write it under `docs/superpowers/plans/` and agree it with the user before any code.

## Intent

The user (often the game master of a tabletop RPG) wants to see **where** the characters are and **how their relations change over time**. Example: on day 1, A and B are friends in the square; on day 2 they are enemies.

Two additions to each role:

- **Physical maps**: simple 2D maps with marked places, on which the same characters of the role are placed.
- **Timeline**: ordered scenes. At each scene the matrix, the relation map and every physical map show the state of that moment.

## Goals

### Physical maps

- A role has **several maps** (for example "Oficina piso 1", "Casa"), switched with tabs. Each map has a name and an optional PNG background.
- 2D, seen from above. No 3D, no layers (nesting of zones covers that).
- Places are marked with three tools:
  - **Polygon**: click point by point, close, give a name and a color.
  - **Rectangle or circle**: drag to create.
  - **Pin**: a named point for a small place.
- Places can be moved, renamed, reshaped, recolored and deleted. They are stored as shapes, not as an image.
- Nesting is deduced from geometry: a place inside another belongs to it. When places overlap, the smallest one wins.
- The app deduces in which place each character is from where it stands.
- Characters are drawn as a circle with their color and name, like on the relation map.
- Dropping a character in a zone puts it in the next free cell of a grid fitted to that zone. When the zone is full, it shows a counter ("Sala (40)"); pressing it shows the list.
- Characters not placed on any map are not shown on any map. They are simply not important at that moment.
- Each map has its own hidden-characters control. It is a view setting and does not depend on the timeline.
- Each map can be exported to PNG (minor priority).
- Clicking a character on a map shows a small menu:
  - **Ver relaciones**: lines from that character to the characters on the same map, in the current scene, colored as on the relation map. Only for the selected character; never all lines at once.
  - **Iniciar grupo**: creates a group with that character.
- **Groups**: one circle that stands for several characters, with name and member count ("Guardias (12)"). Members are added by dragging them onto the group or by picking them from a list. Moving the group moves everyone; pressing it shows the members, and a member can be taken out. A character is in at most one group. Groups exist only on physical maps (not on the relation map) and are temporary: they only move people together.

### Timeline

- **One timeline per role**, shared by the matrix, the relation map and all physical maps. Choosing a scene shows everything at that moment. A character moving from one map to another in a scene is one change: it leaves one map and appears on the other.
- Time is a list of **scenes in order**, each with a name and a free label ("Día 1 mañana", "Día 1 tarde").
- Scenes can be added, **inserted** between two others, **duplicated**, renamed and deleted.
- Each scene stores only **its changes**. What does not change stays as in the previous scene.
- What can change from one scene to another: character positions (map and point, or unplaced), relations (value and type), groups (created, members, moved, dissolved), zones (added, changed, removed) and character statuses.
- Editing in a scene writes the change in that scene. It lasts in later scenes until a later scene changes the same thing.
- Deleting a scene drops its changes; later scenes then follow the scene before it.
- Navigation: a **slider**, a **scene list** and **previous / next buttons**, all three available.
- Existing roles: their current matrix becomes scene 1. New roles start blank (no characters, one empty scene) with the tutorial.
- Relation map: nodes do not move when changing scenes; only the lines change (color and thickness). "Generar mapa" relays them out for the current scene, as today.
- **"Ver cambios"** toggle: highlights what changed in the current scene: matrix cells, relation-map lines, and characters that moved or changed status on physical maps. An **options tab** sets what is highlighted in each view.

### Character statuses

- Each role has its own list of statuses: name, color and a short symbol (an emoji or a letter), for example "Enfermo 🤒", "Herido 🩹", "Prisionero ⛓".
- A status is set on a character in a scene and lasts until removed in a later scene.
- A character can have several statuses at once; their symbols are shown side by side next to the name in the matrix, the relation map and the physical maps.
- **"Muerto"** exists in every role from the start and also draws the character in gray with a cross (✝). Removing it in a later scene "revives" the character.
- Dead characters keep their relations, which can still be edited.

## Non-goals

- No drawing of the map itself (coasts, rivers, roads), brush painting, curved borders or layers. A PNG background covers that.
- No 3D.
- No relation lines on physical maps except for the selected character.
- No groups on the relation map, no characters in two groups, no permanent groups.
- No status lists shared between roles.
- No phone layout yet (still "PC first, nothing may block the phone": pointer events only).

## Constraints

- `CLAUDE.md` rules: zero runtime dependencies, single `index.html` that works from `file://`, Spanish UI, English code and docs, no extra features without asking.
- Must stay within the performance budget of the optimization design with 1000 characters. Add: switching scenes < 100 ms with 1000 characters and 200 scenes.
- Never lose user data. Files of version 1 must keep loading; existing autosaved roles are converted on load, keeping the old copy until the new one is written.

## Data model

Stays in `src/model`, pure and unit-tested, like today.

Not time-dependent (role level): characters (name, color, properties, the existing visibility checkbox), maps (name, background), status definitions, per-map hidden characters, relation-map node positions (`role.positions`).

Time-dependent: everything in the "What can change" list above.

**my call:** a role keeps `scenes: [{ id, name, label, changes: [...] }]`. Each change has a kind (`relation`, `position`, `group`, `zone`, `status`) and its data. The state at scene N is the state at scene N−1 plus the changes of scene N. Scene 1 holds the initial state as changes.

Computing the state: when moving one scene forward or back, apply the difference; on a jump, rebuild from the nearest kept state. Keep a few computed states (checkpoints) only if the budget needs them.

Undo: uses the "store the edit" history from the optimization project. Adding, inserting, duplicating and deleting scenes are undoable.

Deleting a character removes its changes from every scene.

Geometry helpers (point in polygon, area, containing place, grid inside a zone) are pure functions with tests.

## File format

**my call:** version 2 of `matriz-relaciones`.

- Relations stored as a sparse list (one entry per non-zero pair), not as two n×n arrays.
- New fields with Spanish names, like the existing ones: `escenas`, `cambios`, `mapas`, `zonas`, `estados`, `grupos`.
- Background PNGs stored inside the file as data URLs.
- Loading a version 1 file gives a role with one scene that holds its matrix.
- The file stays one `.json` per role. "Cargar" still adds it as a new role.

## Code structure

Follows the current split: pure logic in `src/model`, `src/layout`, `src/map`, unit-tested; a thin DOM layer in `src/ui`.

```
src/model/timeline.js   scenes, changes, state at a scene, insert/duplicate/delete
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

## Suggested phases

The plan must follow the existing execution protocol (stop after each phase for the user's review, log in `docs/progress.md`).

1. Timeline model and file format v2, including reading v1 (no UI).
2. Timeline UI; matrix and relation map follow the scene; "Ver cambios" in matrix and relation map.
3. Physical maps: maps, background, zones (polygon, rectangle/circle, pin), editing.
4. Characters on maps: placement, grid and counter, per-map hidden control, "Ver relaciones", PNG export.
5. Groups.
6. Statuses and "Muerto".
7. Options tab for "Ver cambios", tutorial, README, final review.

## Decisions

From the user (2026-12-17): everything under Goals and Non-goals.

**my call** (to confirm with the user): data model with per-scene changes, file format v2 details, code structure, phase order, characters outside any zone keep a free position, scene 1 holding the initial state.

## Open questions

1. Can scenes be reordered (drag in the list), or only inserted where needed?
2. Characters dropped on a **pin**: shown in a counter and list next to the pin ("Taberna (3)")?
3. Size limit or warning for background PNGs (they make the file and autosave larger)?
4. Should the example role (first run) show a map and a few scenes, or stay as it is?
5. UI names: "Mapa de relaciones" stays; physical maps called "Mapas" or "Lugares"? Timeline called "Línea de tiempo" and units "Escenas"?

## Status

Draft from the conversation of 2026-12-17. Waiting for the user's answers to the open questions and approval.
