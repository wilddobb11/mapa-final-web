# Physical maps: design (delivery 2 of 3)

Brainstormed with the user and checked by an independent reviewer on 2026-12-22. **Approved by the user on 2026-12-22.** It details delivery 2 of `2026-12-17-maps-timeline-design.md` and builds on `2026-12-22-timeline-design.md`; where they differ, this one wins. Plan: `../plans/2026-12-22-maps-implementation.md`; built and merged into `master` (state in `../../progress.md`).

Items marked **(call)** were filled in by the designer, not asked for.

## Intent

The user, a tabletop game master, wants to see **where** the characters are in each scene, on simple 2D maps seen from above, using the same characters and timeline as the relation map.

## Goals

### Screen

- Tabs "Relaciones" and "Mapas" over the right area. The left panel stays as it is.
- A role has several named maps. The "Mapas" tab chooses one and has controls for its layers and places.
- The scene bar works as today: the map shows the scene on screen.
- "Exportar PNG" exports what is on screen, relation map or physical map.

### Maps and layers

- The list of maps is common to all scenes; the **content of each map belongs to each scene**. Deleting a map removes it from every scene, after a confirmation.
- A map has layers, each one a level. A layer can be shown, faded or hidden, and work goes to the active layer. Places and characters follow their layer's visibility. These are view settings: they stay when the scene changes. **(call)** Layers are content, so each scene has its own: adding, renaming, deleting and moving them up or down changes only the scene on screen. Only shown, faded, hidden and the active layer are common to all scenes (matched by layer id, saved with the role, no undo step).
- Deleting a layer leaves the characters and groups on it **unplaced**, after a confirmation that says how many (user, 2026-12-22). Deleting a map does the same. **(call)** The last layer of a map cannot be deleted.
- A layer's background is an optional PNG of up to 20 MB, reduced automatically to 4096 px per side. No drawing tools in this delivery.
- Changed with the user after the Phase 1 measurements: the reduced image is kept as WebP (quality 0.9, **(call)**) when that weighs less than PNG, and the backgrounds a list uses may add up to 300 MB; adding one beyond that is refused. Without this a list with many large backgrounds could not be saved to a file.
- **(call)** The map area has no fixed size. A background sits at the origin at its reduced size, so layers align at the top left corner.

### Places

- Polygon (click point by point, close), rectangle or circle (drag), and pin (a named point). Name and color.
- They can be moved, renamed, reshaped, recolored and deleted, and are stored as shapes.
- Nesting comes from geometry: a place inside another belongs to it; when places overlap the smallest wins.
- **(call)** Moving or reshaping a place does not move the characters in it; their location is worked out again.

### Characters

- Placed by dragging from the list; removed with right click, "Quitar del mapa". In one scene a character is in one place (a map, a layer, a point) or nowhere, and is then not shown.
- Drawn as a circle with color and name, with status symbols; a dead one in gray with ✝.
- The app labels where each one is ("ubicación: taberna", pins included). **(call)** Only places of the character's own layer count, and outside every place it keeps its free position.
- Dropped in a zone, it takes the next free cell of a grid fitted to the zone. A full zone shows a counter ("Sala (40)") that opens the list.
- Each map has its own list of hidden characters; a view setting. The existing checkbox in the character list stays **only for the relation map** and does not affect physical maps (user, 2026-12-22).

### Relations on a map

- Colored as on the relation map, between characters of visible layers only.
- Clicking a character offers "Ver relaciones" (only its lines) and "Iniciar grupo". Checkbox "Ver todas las relaciones". Per character checkbox "Mostrar siempre sus relaciones". All are view settings.
- A character inside a group or behind a full zone's counter has **no lines**; search and "Localizar" highlight the group or counter and open its list (user, 2026-12-22). **(call)** "Ver cambios" highlights it the same way, without opening it.

### Groups

- One circle standing for several characters, with name and count ("Guardias (12)"). Members are added by dragging onto it or from a list, and can be taken out. Moving it moves everyone; pressing it shows the members.
- A character is in at most one group. Groups exist only on physical maps, belong to the scene, and are only a way to move people together.
- **(call)** A group is in one layer; a member added from elsewhere comes to it. A member taken out stays beside the group. A group with no members disappears.

### Apply to following scenes

- Runs only on request, from a button on what is selected: **one place, one layer (background and places) or a whole map**. It touches only the scenes after the one on screen. It never moves characters or groups; the one exception is that removing a layer there leaves those on it unplaced, and the question says how many.
- A later scene that lacks the element gets it. One that has a different version, or had it deleted, is **asked about**: overwrite or keep, with "do the same for the rest". Elements of a layer or map that exist only in the later scene are asked about the same way (keep or delete).
- **(call)** So that a deliberate deletion is not undone silently, a scene remembers what was deleted in it, and copies of the scene keep that memory.
- **(call)** Deleting a place offers "Borrar también en las escenas siguientes". Identical copies are deleted; changed ones are asked about (keep or delete).
- **(call)** Elements are matched across scenes by id, not by name. Applying a place to a scene without its layer creates the layer (name, no background); if the layer was deleted there, it asks first.
- **(call)** One question per conflict; "do the same for the rest" covers only the same kind, so overwriting never turns into deleting. Cancelling aborts the whole apply.
- One apply is one undo step.

### Scenes, search, changes

- "Nueva" and "Duplicar" copy the maps and positions; moving or deleting a scene affects no other. Editing changes only the scene on screen.
- Search highlights characters on physical maps too. **(call)** The active tab decides what "Localizar" and Enter in the search box do: on "Relaciones", as today; on "Mapas", they switch to the character's map and layer and centre on it, or say that it is not placed.
- **(call)** "Exportar PNG" on a map exports the whole current map, not only the window, respecting hidden layers and characters.
- "Ver cambios" also highlights characters that moved or changed status on the maps, with its choice in Opciones.

### Data, example, help

- Existing roles load unchanged, with no maps.
- The example role gets a map with places, characters and a move between scenes. Tutorial and README explain maps.

## Non-goals and anti-goals

- No drawing tools, fog of war or player view (delivery 3). No missions.
- No 3D, no recognition of images, no groups on the relation map, no permanent groups, no phone layout.
- Anti-goals: an edit in one scene changing another without "Aplicar"; losing data during the upgrade; images copied once per scene.

## Constraints

- `CLAUDE.md`: zero runtime dependencies, single `index.html` that works from `file://`, Spanish UI, English code and docs, no extra features without asking.
- Keyboard and screen reader access, light and dark themes, pointer events only. **(call)** Everything done by dragging or drawing also works by keyboard ("Poner en…" for characters, arrow keys to move and draw).
- Ordinary campaigns (about 100 characters, 150 scenes): switching scenes stays under 100 ms, maps included **(call)**. Long operations use the loading screen.

## What changes in existing behavior

- **Screen:** the two tabs, the "Mapas" view, location in the character list or editor, a new "Ver cambios" option.
- **"Exportar PNG", search and "Localizar":** extended to physical maps as above.
- **File format:** a new version number, with images stored once inside the file. Versions 1 and 2 keep loading; older builds refuse the new one. Without the new number the delivery 1 build would open the file and drop the maps on the next save.
- **Autosave (authorized 2026-12-22):** a new place for images, so they are written only when added or changed. Interval and rules stay. Existing records are not rewritten destructively; a build from before cannot open the upgraded autosave **(call)**.
- **Undo:** also covers map edits and "Aplicar".
- **Deleting a character** also removes it from every scene's maps and groups.

## Approaches

- **A (chosen by the user):** each scene has its own version of each map; identical ones share data until one is edited, as relation tables do today. Images are stored once and referred to. Proven and safe; editing one place stores another copy of that map's places.
- **B:** a base map plus differences per scene. Smallest, but much more logic, and a fault in the base reaches every scene.
- **C:** each place stored once with the scenes it appears in. "Aplicar" would be nearly instant, but it works unlike the rest of the app and every scene action would have to visit every place.

## Phases

Stop after each one for the user's review and log it in `docs/progress.md`.

1. Model, geometry, file format and image storage (no screen), then **measure** with large backgrounds and 150 scenes: memory, file size, save, load, autosave write and switch times. Report before building the screen.
2. "Mapas" tab, maps, layers, backgrounds.
3. Places.
4. Characters on maps, location, search and "Localizar".
5. Relations and groups.
6. "Aplicar a las escenas siguientes".
7. "Ver cambios", PNG export, example, tutorial, README, final review.

## Left to the builder

In-memory and database layout, field names (Spanish, like the existing ones), geometry helpers, look of controls and highlights, the list of a full zone or group.

## Changes after the design (approved by the user, 2026-12-23)

- With nothing selected, the arrows move the view.
- Group circles and zone counters also say how many of theirs the map hides.
