# Fading far relations - design

Date: 2026-12-26. Status: approved by the user (2026-12-26). Part 3 of 4.

## Intent

Long lines to far characters clutter the map. Keep the important ones in sight.

## Goals

- An option that draws long, weak relations more transparent.
- On the relation map, strong relations, positive or negative, stay visible however long.

## Non-goals

Hiding lines, changing the layout, filtering by value.

## Approaches

A) Fade by length only: cleanest, but the layout puts enemies far apart, so strong enmities would vanish. B) Fade by length, less the stronger the relation. The user chose **B**.

## Behavior

- A checkbox "Atenuar lejanas" (off at first) and a slider for how much.
- Fading grows with the length of the line on the map and shrinks with the strength |value|. A relation of 10 or -10 never fades. A line with only a type (value 0) fades like the weakest.
- With a character selected, all their lines are drawn in full. Lines lit by a search are not faded.
- Zooming does not change what is faded.
- With "Ver cambios" on, the lines that changed are never faded; the others fade as usual (user, 2026-12-26).
- On a physical map only the distance between the characters on that map counts: strong relations, 10 or -10 included, fade too when far (user, 2026-12-26). The strength counts on the relation map only.

## Calls of Claude, to check

- The control is in the bar of the "Relaciones" map and applies to the lines of the physical maps too.
- The choice belongs to the app, not to each list, like the theme.
- The PNG and the player view look like the screen.
- A faded line never disappears completely.

## How (builder)

One pure function gives the opacity of a line from its length, value and the slider; length is compared with the usual spacing of the layout, and on a physical map with the usual length of its lines. Lines are still stroked in a few groups (opacity in steps), so large casts stay fast. The exact curve is left to the builder and adjusted with the user.
