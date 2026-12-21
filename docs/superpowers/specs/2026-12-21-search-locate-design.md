# Search, locate and accessibility: design

Requested by the user on 2026-12-21; design approved the same day. Builds on `2026-12-15-friends-design.md`.

## Intent

With hundreds or thousands of characters it is hard to find one: in the list, and above all on the map after "Generar mapa" repositions everything. The user wants to (1) find where a character is on the map, (2) search characters by name or by property ("edad", "magia") with the matches lit up in the list and on the map, and (3) know the app is usable with a keyboard and a screen reader.

## Goals

- **Locate:** right click on a character in the list gives "Localizar en el mapa": the map centers and zooms on the node and the node pulses briefly. A "Localizar" button in the character editor does the same for keyboard users.
- **Search bar** above the tabs (visible with the list and with the map), one text box.
- **Accessibility audit** against WCAG 2.2 AA: keyboard, focus, screen reader names, contrast, motion; a short report, then fix what is clear and cheap.

## Search rules (user decision: plain text, also "edad 30" and "edad: 30")

- Case and accent insensitive. The query is split on spaces and `:`; each piece is a word.
- A character matches when every word appears in at least one of these texts: `name`, or `name + key + value` of one single property. So `magia` finds the property or value "magia"; `edad 30`, `edad: 30` and `Ana edad 30` find "edad" with "30" in the same property.
- A word matches as a substring, so "30" also finds 130 or 300 (known, accepted).
- An empty query matches everyone (no filter).
- Counter "12 de 400"; Esc clears; Enter moves the map to the next match.
- **List:** only the matches are shown.
- **Map:** non-matches are dimmed, matches get a ring and show their name even below the usual zoom, up to 50 matches (above that, only the ring). The matrix is not filtered.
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
