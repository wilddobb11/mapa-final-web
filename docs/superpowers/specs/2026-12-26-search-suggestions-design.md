# Search suggestions - design

Date: 2026-12-26. Status: approved by the user (2026-12-26). Part 2 of 4; built after attributes.

## Intent

The user does not always remember what a list holds (property names, values). The search box must show it.

## Goals

- Pressing the empty search box shows what the list has, without typing.
- Typing narrows the suggestions. Free typing keeps working as today.

## Non-goals

A query builder, saved searches, changes to what a query matches (beyond attributes, part 1).

## Approaches

A) List visible as soon as the box is pressed. B) Only while typing: less in the way, useless when nothing is remembered. The user chose **A**.

## Behavior

- Empty box: three groups, "Atributos", "Propiedades" (names) and "Relaciones" (types). A group with nothing is not shown; with all three empty, no list.
- Choosing an attribute or a property writes its name and lists its values (categories), each with how many characters have it. Choosing a value writes name and value, and searches.
- Choosing a relation type writes it and searches. Types the search cannot find today (under 3 letters) are not offered.
- While typing: matching property names, values (as "facción: Rebeldes"), relation types and character names, ignoring case and accents. Choosing a character writes their name.
- Mouse, arrows and Enter; Esc closes the list, a second Esc clears as today. Enter with no suggestion highlighted jumps to the next match, as today.
- A long group scrolls; it never pushes the page.

## Calls of Claude, to check

- A value contained in a longer one matches both ("Chile" also finds "Chile Norte"), as the search does today.
- Agreed with the user (2026-12-26): free properties with the same word as a relation type are found too, as attributes are, so that no suggestion comes out empty.
- Suggestions come from the scene on screen for relation types, as the search does.

## How (builder)

A pure function in `model/` gives the suggestions for a role and a text; a new `ui/` file draws the list as an accessible combobox. Computed once per role revision. No new dependencies.
