# Timeline and character statuses: design (delivery 1 of 3)

Approved by the user on 2026-12-22. It details delivery 1 of `2026-12-17-maps-timeline-design.md`; where they differ, this one wins. Deliveries 2 (maps) and 3 (drawing, fog, player view) are planned later, in a new session.

## Intent

The user is a tabletop game master with a campaign of over a month of game time (30 or more scenes, more when a day is split into morning, night, dream world and so on). They want to see **how characters and their relations stand at each moment**, move through those moments, and reorder them, without any risk of conflicts or corrupted data.

## Goals

### Scenes

- One timeline per role: an ordered list of scenes, each with a name and a free label ("Día 1 mañana").
- **Each scene is a complete, independent page.** An edit changes only the scene on screen; nothing carries over to any other scene.
- **Nueva:** copies the last scene, appends the copy at the end and shows it (advance the story).
- **Duplicar:** copies the scene on screen and places the copy right after it (insert in between).
- **Mover:** the scene takes its whole content to its new place; no other scene changes. Like moving a page of a book; the order is the master's responsibility.
- **Borrar** (with confirmation) and **Renombrar** (name and label). The last remaining scene cannot be deleted.
- A scene holds in this delivery: relations (value and type) and each character's statuses.
- Common to all scenes: characters (name, color, properties), the visibility checkbox, status definitions, and the node positions of the relation map. Adding a character adds it to every scene (without relations); deleting one removes it from every scene.

### Screen

- A bar at the bottom of every screen: previous and next buttons, a slider, the name of the current scene, the **Ver cambios** toggle and an **Escenas** button that opens the scene list with its actions.
- The matrix, the relation map, the character list and the search all show the scene on screen.
- The relation map keeps its nodes still when the scene changes; only lines and statuses change. "Generar mapa" lays out with the relations of the scene on screen, and the positions apply to all scenes.
- Everything is reachable by keyboard and labelled for screen readers, in light and dark themes, UI text in Spanish.

### Statuses

- Each role has its own list of statuses: name, color and a short symbol (emoji or letter), for example "Herido 🩹".
- A status is set or removed for a character in the scene on screen. A character can have several; their symbols show side by side by the name in the matrix and the relation map (**my call:** also in the character list).
- **"Muerto"** exists in every role and also draws the character in gray with ✝. Dead characters keep their relations, which can still be edited.
- **my call:** statuses are set in the character editor; the list of statuses is edited in a small dialog opened from there. Deleting a status definition removes it from every scene, after a confirmation.

### Ver cambios

- Highlights what differs between the scene on screen and the one before it in the current order (nothing on the first): matrix cells, relation-map lines and characters whose statuses changed.
- The user chooses what is highlighted in each view. **my call:** as a section of the existing Opciones dialog; a removed relation shows as a faint marked line.

### Existing data, example, help

- An existing role becomes a timeline with one scene holding its matrix.
- The example role gets a few scenes and statuses (its physical map comes with delivery 2).
- Tutorial and README explain scenes and statuses.

## Non-goals and anti-goals

- No automatic propagation between scenes (no "apply to following scenes" in this delivery).
- No physical maps, groups, drawing, fog or player view (deliveries 2 and 3). No missions.
- No searching by status, no statuses in CSV, no status lists shared between roles, no phone layout.
- Anti-goal: an edit, move or delete in one scene changing another one; losing data during the upgrade.

## Constraints

- `CLAUDE.md`: zero runtime dependencies, single `index.html` that works from `file://`, Spanish UI, English code and docs, no overengineering, no extra features without asking.
- **Do not change already implemented, approved behavior without the user's authorization.** The changes listed below are the ones this design needs.
- Version 1 files keep loading. No character or scene limit is imposed.
- Ordinary campaigns (up to about 100 characters and 150 scenes): switching scenes feels immediate (under 100 ms). Long operations use the existing loading screen.

## What changes in existing behavior

- **Autosave (authorized 2026-12-22):** each scene is stored separately and only changed scenes are written. This upgrades the IndexedDB database; the old records are kept until the new ones are written and read back. A build from before this delivery cannot open the upgraded autosave.
- **File format:** version 2 of `matriz-relaciones`: scenes, sparse relations, status definitions, unchanged relation tables not repeated. Version 1 still loads. Older builds refuse version 2 files.
- **Undo:** one history per role covering scene edits and scene actions; undoing an edit made in another scene shows that scene. **my call.**
- **Screen:** the bottom bar, status symbols in matrix, map and list, the status section of the character editor, a new section in Opciones. The PNG export shows the scene on screen with its statuses.

## Approaches

- **A (chosen by the user):** every scene is its own complete copy; the scene on screen behaves like today's role, so matrix, map, search and undo barely change; unchanged tables are shared to save space. Simplest and hardest to corrupt; large with many characters times many scenes.
- **B (fallback):** a common base plus differences per scene. Small, but more logic, and a fault in the base reaches every scene.
- **C (rejected):** relations shared row by row. Rewrites how the whole app keeps relations.

Estimates with A and relations changing in every one of 150 scenes: about 10 MB for 50 fully related characters, 25 MB for 300 characters with 20 relations each, 85 MB for 1000 with 20 (heavy to save and load).

## Suggested phases

Follow the project protocol: stop after each phase for the user's review and log it in `docs/progress.md`.

1. Scene model and file format v2 (no screen), then **measure** with a generated campaign of 300 characters (about 20 relations each) and 150 scenes: memory, file size, save, load and switch times. Report the numbers to the user before building the screen; if they are bad, discuss B.
2. Autosave per scene and the upgrade of stored data.
3. Bottom bar, scene list and actions; views follow the scene; undo.
4. Statuses and "Muerto".
5. Ver cambios, example, tutorial, README, final review.

## Left to the builder

In-memory shape of scenes and how sharing is done (an edit must never leak into another scene: test it), database layout, version 2 field names (Spanish, like the existing ones), look of the bar, the list and the highlights, how moving is offered in the list (it must work by keyboard).

## Status

Builder check passed; approved by the user on 2026-12-22. Plan: `docs/superpowers/plans/2026-12-22-timeline-implementation.md`. Built; its state and known limits are in `docs/progress.md`.
