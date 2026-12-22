# Search, locate and accessibility: design

Requested by the user on 2026-12-21; design approved the same day. Builds on `2026-12-15-friends-design.md`.

## Intent

With hundreds or thousands of characters it is hard to find one: in the list, and above all on the map after "Generar mapa" repositions everything. The user wants to (1) find where a character is on the map, (2) search characters by name or by property ("edad", "magia") with the matches lit up in the list and on the map, and (3) know the app is usable with a keyboard and a screen reader.

## Goals

- **Locate:** right click on a character in the list gives "Localizar en el mapa": the map centers and zooms on the node and the node pulses briefly. A "Localizar" button in the character editor does the same for keyboard users.
- **Search bar** above the tabs (visible with the list and with the map), one text box.
- **Accessibility audit** against WCAG 2.2 AA: keyboard, focus, screen reader names, contrast, motion; a short report, then fix what is clear and cheap.

## Search rules (user decisions, 2026-12-21, extended with relations 2026-12-22)

- Case and accent insensitive. The query is split on spaces and `:`; each piece is a word.
- **Characters:** a character matches when every word appears (as a substring) in `name`, or in `name + key + value` of one single property. `edad 30`, `edad: 30` and `Ana edad 30` find "edad" with "30" in the same property; "30" also finds 130 (accepted).
- **Relations:** a whole word of a relation type used in the list searches relations (types are split on spaces and punctuation; "de", "del", "con" and the type's own short words are then ignored). Gender and plural endings are ignored (`amigos` finds `amigas`, `rival` finds `rivales`). Words shorter than 3 letters are never type words.
- A number from -10 to 10 right after a type word is the exact value (`amigos 5`). The other words say whose: at least one of the two characters matches them (`Ana enemigos`, `magia amigos`).
- A query that is only a number from -10 to 10 (`-3`) finds characters as above and also relations with that value.
- A relation matches in either direction. The matches are then both characters of each matching relation.
- A name or property equal to a relation type is read as a relation (accepted limit).
- An empty query is no filter.
- Counter "12 de 400"; Esc clears; Enter moves the map to the next match.
- **List:** only the matches are shown. Adding a character clears the search.
- **Map:** while a search is active everything that does not match stays dimmed: non-matching characters and every line that is not a matching relation, even after clicking a character (its value and type labels show only on matching lines). Matches get a ring and show their name below the usual zoom, up to 50 matches. Without a search the map looks as before. The matrix is not filtered.
- Locating a character outside the filter centers and pulses it without lifting the filter. A hidden character is listed but not on the map.
- On very large roles the search waits briefly for the typing to stop.
- The search state is not saved and not part of undo or the autosave.

## Non-goals and anti-goals

- No fuzzy search, no saved searches, no matrix filtering, no new file fields.
- Anti-goal: the search must not freeze the page at 2500 characters (it must feel instant); no write to the role or the autosave.

## Constraints

- Zero runtime dependencies; vanilla JS; UI text in Spanish; code and docs in English.
- The 300-or-fewer layout stays identical; the map model rebuild must not run on every keystroke (the search only changes drawing).
- Right click must work in the browser; in the `.exe` the page's `contextmenu` event must still arrive although the native menu is suppressed for non-editable targets (the user checks it; the button is the fallback).

## Approaches

One sensible way: a pure matcher module plus a small search state shared by the list and the map, both redraw from it. A matching engine inside the map or a precomputed index were rejected: the matcher is cheap (about 2500 characters times a few properties per keystroke) and an index adds code with no need.

## Left to the builder

Exact look of the menu, the ring and the pulse; debounce (if any); how the viewport animates to the node; wording of the report.

## Status

Approved by the user on 2026-12-21. Plan: `docs/superpowers/plans/2026-12-21-search-locate-implementation.md`.
