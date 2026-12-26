# Search suggestions: work plan (part 2 of 4)

Spec: [2026-12-26-search-suggestions-design.md](../specs/2026-12-26-search-suggestions-design.md). Approved by the user (2026-12-26). New branch `suggestions`, from `master`.
Each phase is tests first, gets an entry in `docs/progress.md`, stops for your review and is committed when you approve it.
I implement it myself, with one reviewer subagent at the end. No new dependencies, UI in Spanish, nothing pushed unless you ask.

## Phase 1: data (no new screen, but the search improves)
- [x] Save this plan in the project, correct the lines that say attributes are not on `master`, and write in the designs what you decided on 2026-12-26:
  - Lines: with "Ver cambios" on, the lines that changed are never faded; the others fade as usual.
  - Lines on the physical map: "far" is the distance between the characters on that map, compared with the usual length of its lines. With the option on, only distance counts: strong relations (10 or -10) fade too.
  - Lines on the relation map: as designed, the stronger the relation the less it fades, and 10 or -10 never does.
  - Fog: a second Esc leaves the mode, as in "Dibujar"; the frame is never shown in the player view.
- [x] `src/model/search.js`: a free property with the same word as a relation type is found, as attributes already are. `facción aliados` gives those characters; `aliados` alone gives them and the relations.
- [x] New `src/model/suggestions.js`, a pure function from a list and a text to what to offer:
  - Empty text: "Atributos", "Propiedades" and "Relaciones"; an empty group is left out.
  - A chosen attribute or property: its values, each with how many characters have it.
  - Text being typed: names of properties, values, relation types and characters, ignoring case and accents.
- [x] Relation types come from the scene on screen; those the search cannot find (under 3 letters) are not offered.

## Phase 2: the list on screen
- [x] New `src/ui/suggestions.js`, joined to the box in `src/ui/search.js`. It floats over the page, so nothing moves, and scrolls when long.
- [x] Mouse, arrows and Enter. The first Esc closes the list, the second clears. Enter with nothing highlighted goes to the next match, as today.
- [x] Choosing a property writes its name and opens its values; choosing a value, a relation type or a character writes it and searches.
- [x] It closes when leaving the box or changing list, and is announced to screen readers.
- [x] Browser checks: mouse, keyboard only, both themes, 360 px wide.

## Phase 3: closing
- [x] Tutorial, README, `docs/project.md`, test guide and pending checks.
- [x] Independent review and its fixes, full tests, `.exe` and desktop zip rebuilt.

## Cases I will test on purpose
- Every suggestion offered finds at least one character or relation when chosen.
- An attribute and a free property with the same name: offered once, with the values of both.
- Values with spaces, colons, accents, only numbers or very long; empty values are not offered.
- Undo, a scene change or an edit while the list is open: it never offers what no longer exists.
- 2500 characters with thousands of different values: typing stays fluid and the list shows a limited number.
- Ctrl+Z, dialogs and the player view behave as before with the list open.
