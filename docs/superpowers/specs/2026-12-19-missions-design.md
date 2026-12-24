# Friends: missions — design

**Superseded by `2026-12-23-missions-design.md`; kept as history.**

Date: 2026-12-19. Third project. Requires `2026-12-17-optimization-design.md` and `2026-12-17-maps-timeline-design.md` to be done first, since missions use zones, positions per scene, the timeline and character properties. The implementation plan is not written yet: write it under `docs/superpowers/plans/` and agree it with the user before any code.

**Needs review before planning (noted 2026-12-22):** this draft assumes changes that carry from one scene to the next. The agreed timeline has independent scenes (`2026-12-22-timeline-design.md`), so a development that lasts several scenes and the mission state per scene must be designed again with the user. Also out of date since physical maps were built: the file format is version 5, not 2 (fog and drawings were added), and the geometry lives in `src/map/geometry.js`, not `src/model/places.js`.

## Intent

The relation system was born in a narrative role without dice; the mission idea comes from a role that uses dice. Missions must serve both. A mission is a pending task tied to a place on a physical map. The app organizes the information; **the game master always decides**. Nothing is automated: no dice are rolled by the app, no success chance is computed, nothing is approved or failed on its own.

## Goals

### The mission

Each role has its own missions. A mission has:

- Name and description.
- A **target zone** on one of the role's physical maps: an existing zone, or one drawn for the mission with the same tools (polygon, rectangle/circle, pin).
- **Maximum participants**: a number, or empty for no limit.
- **Development length** in scenes: how long the participants stay in the place.
- **Evaluation mode**, chosen when creating it: "sin dados" or "con dados" (shows a field to write the roll). The app never rolls.
- **Required attributes** and **bonus attributes** (see below).
- A **secret** checkbox: when on, the mission card does not show the bonus attributes; they appear only during evaluation.

### Attributes

Both kinds are conditions on the character's existing properties (key and value), for example "Fuerza ≥ 3" (number) or "Tribu = Fianna" (text).

- Keys are compared without case, and are picked from a list of the keys already used in the role, to avoid typos.
- **Required attributes are informative, not blocking.** The app shows who meets them; the master can still let anyone take part (three level-1 nurses may try a mission that asks for Medicina 4).
- **Bonus attributes** are only shown. For a team, each bonus attribute appears once (not repeated per character) with the values of the characters who have it, for example "Sigilo: Ana 3, Luis 2, Bea 1".
- No percentages, no cap, no computed totals.

### Phases

Names chosen: **Asignación → Desarrollo → Desenlace**.

1. **Asignación**: a character arrives in the target zone (the app detects it from its position in that scene), or the master assigns it, and the app places it in the zone in the next scene as a normal timeline change. A group arriving counts as all its members.
2. **Desarrollo**, two steps:
   - **Candidates**: the app lists the characters in the zone or assigned, marking for each which required attributes it meets and which it does not, and which bonus attributes it has. The master moves who goes on to the next step. If the maximum participants is passed, the app warns but does not block.
   - **Evaluation**: shows the team's bonus attributes (once each, with values). With "con dados", the master writes the roll by hand ("1d100 → 37", "4 éxitos") and it is recorded. The master then approves or fails freely, whatever the roll says, or decides without rolling.
   - Participants stay fixed in the place during the development length.
3. **Desenlace**: the mission is recorded as **cumplida** or **fallida**, with the roll (if any) and a note. In the next scene the participants are free to move. Consequences (statuses, relations, positions) are handled by the master by hand.

### Timeline

- Mission state (pending, in development, cumplida, fallida), participants, roll and note are timeline changes, so moving the slider shows each mission as it was.
- "Ver cambios" also highlights missions that changed phase in the current scene.

## Non-goals

- No dice rolling, success percentages, bonus math or automatic approval.
- No automatic consequences of success or failure.
- No blocking by required attributes.

## Data model

**my call:** missions live in the role (`role.missions`), with their definition (name, description, map, zone, maximum, length, mode, secret, required and bonus conditions) at role level, and their progress (phase, assigned, candidates, participants, roll, result, note) stored as timeline changes of a new kind `mission`. Condition evaluation (does a character meet "Fuerza ≥ 3"; which bonus attributes a team has) is a pure function with tests. Mission zones reuse the zone geometry of `src/model/places.js`.

## File format

**my call:** a new field `misiones` in a new file version (version 2 is already what the timeline writes, without maps or missions). Older files keep loading with no missions.

## Code structure

```
src/model/missions.js   definitions, conditions, phases, team bonus list
src/ui/missions.js      mission list and editor, candidates and evaluation views
src/ui/places.js        draws mission zones with their own style; click on a zone opens the mission
tests/missions.test.js
```

Names may change in the plan; keep the split between pure logic and UI.

## Decisions

From the user (2026-12-19): everything under Goals and Non-goals, including the phase names, informative required attributes, the secret checkbox, no percentages, and the master's free decision.

**my call** (to confirm with the user): data model, file format field, code structure.

## Open questions

1. **Deadline**: besides the development length, can a mission expire (for example "before scene X") and then be marked as fallida, or does the master close it by hand?
2. Besides properties, should conditions also allow **statuses** ("no Herido") or **relations** ("relación con X ≥ 5")?
3. Can a character take part in two missions in development at the same time? Proposal: no, since it is fixed in one place.
4. Can the master move a character during its development length (for example, it flees)? Proposal: yes, with a warning that it leaves the mission.
5. Where are missions listed: a "Misiones" tab in the left panel, on the map, or both?

## Status

Draft from the conversation of 2026-12-19. Waiting for the user's answers to the open questions and approval.
