# Friends: missions — design

Date: 2026-12-23. Replaces the draft `2026-12-19-missions-design.md`. Status: **approved by the user**; built, checked by a second reviewer and merged into `master` (2026-12-24). Plan: `../plans/2026-12-23-missions-implementation.md`.

## Intent

A mission is a reminder that something is pending at a place. When characters are there, the app shows who meets what it asks for, and the game master records how it ended. The app organizes; the master decides. Keep it simple: more is added only when the user asks.

## Goals

- A mission has a name, an optional description, one place and zero or more requirements.
- It is attached to an existing place (zone or pin) of a physical map.
- It does not depend on scenes: one definition and one state for the whole list.
- It reads the characters standing in its place in the scene on screen and shows, per requirement, who meets it.
- Requirements only inform. Nothing is blocked or decided by the app.
- The master records it as "Completada" or "Fallida", with an optional note; the record keeps who was there.
- Players never see missions.

## Non-goals

Phases, duration, moving characters, maximum participants, bonus attributes, secret missions, dice or roll field, automatic consequences, highlighting in "Ver cambios", search.

## Behavior

**Requirements.** Each one is a property name, a condition and a value: "al menos" (numbers, `>=`; a decimal comma is accepted) or "igual a" (text). Names and text are compared ignoring case and surrounding spaces. A character meets it if any of its properties with that name does; a missing property or a non-number for "al menos" does not. A mission without requirements shows the characters with no marks. **my call:** the name field suggests the property names already used in the list and accepts new ones.

**Who is there.** **my call:** every character standing inside the place's shape, on the place's layer, in the scene on screen. Places nested inside count; group members count at the group's position; hidden characters count. A pin uses its current radius.

**On the map.** A pending mission draws "❗" on its place (faded with its layer, not drawn when the layer is hidden). Pressing it opens the mission card; with several pending missions on one place it opens the list for that place. Pressing the place elsewhere does what it does today. The mark is not drawn or clickable in "Niebla", "Dibujar" or the player view, and is not in "Exportar PNG".

**List.** A "Misiones" button on the maps tab lists every mission of the list, pending first, with its map and place, and a state. From there: open, create, edit, delete. "Lugares" also offers "Nueva misión" on each place. Creating from "Misiones" asks for map and place.

**Card.** Name, description, requirements, the characters there with a mark per requirement, a note field, and "Completada" / "Fallida".

**Closing.** Stores the result, the note and the names of the characters there at that moment (names as text, so later deletions do not change the record). Closing with nobody there is allowed. The note is also kept when the card is closed without an outcome ("Cerrar" or Esc; changed with the user on 2026-12-24). A closed mission loses its "❗", shows its record and can be reopened, which discards the result and participants and keeps the note.

**Missing place.** If the place is not in the scene on screen (deleted, or the scene never had it), the mission stays in the list as "lugar no presente", with the last known place and map names, and reads nobody. It can be closed, edited to another place or deleted. Deleting a place or a map never deletes a mission. "Aplicar … a las siguientes" keeps place ids, so it brings the mission's place back.

**Undo.** Creating, editing, deleting, closing and reopening are each one undo step.

## Data

```
role.missions = [{ id, name, description, mapId, placeId, mapName, placeName,
                   requirements: [{ key, op: 'min' | 'equals', value }],
                   status: 'pending' | 'done' | 'failed', note, participants: [name] }]
```

- **my call:** role level, saved with the role record in the autosave (no database upgrade), with a journal entry for undo.
- File format **version 6**, new field `misiones`; maps and places are referred to as the file already refers to them. Versions 1-5 still load, with no missions. Earlier builds cannot open a version 6 file.

## Code

```
src/model/missions.js       create, edit, delete, close, reopen; who is there; requirement checks
src/model/fileMissions.js   missions in the file
src/ui/missions.js          list, editor and card
tests/                      missions, fileMissions, storage and undo cases
```

## Changes to what is already approved

- Maps tab: a "Misiones" button and the "❗" mark. The toolbar must not wrap or move the map at 1366 px wide.
- "Lugares" dialog: a "Nueva misión" button per place.
- File version 6.
- **my call:** the example list gets one mission, and the tutorial and README one short mention.

## Constraints

The rules of `CLAUDE.md`: no runtime dependencies, single `index.html`, Spanish UI, English code and docs, pointer and keyboard use, user text never through `innerHTML`.

## Approaches

- **A (chosen by the user):** the mission is attached to an existing place. No new geometry tools. Places belong to scenes, so a scene can lack the place.
- **B:** the mission has its own zone, outside scenes. Never missing, but it duplicates the drawing of places and does not follow a place that moves.

Earlier, on scenes: a state per scene and a start-plus-duration model were dropped when the user cut the link with scenes.

## Left to the builder

Layout of the card and list, the size and position of the mark, wording of messages.
