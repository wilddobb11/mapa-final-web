# Map-first interface - design

2026-12-26. State: approved by the user (2026-12-26). They will review once, at the end, with the `.exe`; nothing is pushed to GitHub before that. Built, and uploaded to `mapa-final-web` at the user's request; not evaluated yet.

## Intent

The user wants an interface that is more comfortable and more pleasant at first sight, did not know how to define it, and asked for a walk through the app and a comparison with others. Decided by the user: the map rules and everything else appears when it is needed. They allowed changing whatever is worth changing, approved behavior included. Everything below that is not in this paragraph is Claude's proposal.

## What was found (1366 x 768, example list)

- The map takes 50 % of the window; 42 % with the fog bar, which needs two rows.
- 46 controls in sight or reach at the start, 74 on "Mapas" with a character selected, nearly all with the same weight.
- The character editor shrinks the list from 8 rows to about 3 and a half, and is itself cut.
- The unfolded "Colores" box covers a character of the example.
- The matrix shows 5 of 8 columns.
- List rows are 44 px high, not the 36 px approved on 2026-12-24: the base rule comes later in `styles.css` and wins over the one of the wide layout.

Other apps: Kumu shows the profile of what is selected in a side panel that can be hidden; Foundry VTT 13 starts with its side bar collapsed; Figma tried floating side panels and went back to fixed ones because they slowed people down.

## Goals

- At 1366 x 768 the map takes about 70 % of the window with the character list open, and more with it folded.
- Selecting, changing tool or changing mode never moves or resizes the map.
- The whole matrix of the example is in sight.
- One look: blue only for what is active, few borders, few text sizes.

## Not included

- New features, the data, the `.json` format, the autosave, the shortcuts, the items of the menus (except those that name a moved control).
- What the maps draw, the PNG and what players can see.
- The phone layout (postponed). Narrow windows must stay usable down to 360 px, as today.

## Anti-goals

- Hiding something so well that it cannot be found: each hidden control has a visible, named button.
- Losing keyboard access, focus order or accessible names.

## Approaches

- **A, chosen by Claude on the user's behalf: the map in the center, tools floating at its edges, one side panel at a time.** Largest gain; it touches many screens and browser checks.
- B: only colors, sizes and spacing. Cheap, but the map stays at half the window.
- C: everything in floating panels that can be moved. Flexible, but they cover the map and need arranging; Figma went back from it.

## The screen

```
Archivo Editar Ver Mapas Ayuda | Guardar ↶ ↷   [Relaciones|Mapas|Matriz]   Lista ▾
┌ Buscar…  [+][‹] ┬───────────────────────────────────────────────┐
│ ● Lira          │ [map ▾]        [Misiones Capas Jugadores Aspecto]
│ ● Sela          │ ▢                                  ┌ Lira  × ┐│
│ ● Morwen        │ ○                                  │ …       ││
│                 │ ✎                                  └─────────┘│
│                 │                                 [+ − Ajustar] │
└─────────────────┴───────────────────────────────────────────────┘
 ◀ ▶ ───●─────   El encuentro (1 de 3)            Ver cambios  Escenas
```

**Top row (48 px).** Menus, "Guardar", ↶, ↷, the notice "Sin guardar en archivo", the three views, the list selector. The visible title goes away (the window already has it); a hidden heading stays for screen readers.

**Views.** "Relaciones", "Mapas" and "Matriz" are three views of the center, as one tab list. "Personajes" stops being a tab: the list is always the left panel.

**Left panel (260 px).** Search, "+" (shows the field for a new name), "‹" (folds the panel) and the list with 36 px rows. Folded, a "Personajes" button over the view brings it back. The choice is remembered in the settings. The box that shows or hides a character on the relation map becomes an eye: seen on hover, on focus and always when the character is hidden. On touch it is always seen. Searching with Ctrl+F is not taken over.

**Right panel (300 px).** One at a time: the character's sheet or "Mapas y capas". It lies over the map, under the buttons of the top right, so the map does not move. "Fijar" gives it a column of its own, one choice for both, taking the place of today's setting of the layers panel, whose saved value is kept. Esc or "×" closes it (built: Esc only while it lies over the map; fixed, it stays, as the layers panel already did).

- A click on a character in the list opens the sheet. A click on one on the map highlights its lines, as today, and changes the sheet only if it is open.
- If the sheet would cover the selected character, the map is moved just enough to show it. This is the only exception to "the map never moves".
- The sheet holds what the editor holds today, in this order: name and color, place and "Localizar", statuses, attributes, properties, "Oculto para jugadores", "Borrar personaje".

**Matrix.** Fills the center. The editor of a relation opens in the right panel's place, beside the grid. **Cost:** the matrix and the relation map are no longer seen side by side.

**Over the relation map.** "Generar mapa" and "Reorganizar" at the top left; "Aspecto" at the top right.

**"Aspecto".** Opens a small box with "Colorear por" and its categories, "Editar atributos…", and "Atenuar lejanas" with its slider. Closed at the start; it stays open until closed, and remembers it. While an attribute colors the map, the button says which: "Aspecto: bando". Each map tab keeps its own fading, as today.

**Over the physical maps.** Map selector at the top left. Under it, one toolbox of icons, the one "Dibujar" already has, for the three modes:

| Mode | Toolbox | Strip at the top left |
| --- | --- | --- |
| Places | Seleccionar, Polígono, Rectángulo, Círculo, Chincheta; "Niebla" and "Dibujar" with their names | none |
| Niebla | Destapar / Cubrir; Mover, Pincel, Rectángulo, Polígono, Lugar; brush size | name, Cubrir todo, Destapar todo, "Aplicar a las siguientes" (layer or map), Salir (Esc) |
| Dibujar | as today | name, layer, background, "Relleno", "Cuadrícula", Salir (Esc) |

Every icon has its name as tooltip and accessible name. The hint line floats at the bottom center. "Misiones", "Capas", "Vista de jugadores" and "Aspecto" are at the top right. The player view keeps its own bar and uses the fog toolbox.

**Look.** Controls 34-36 px high with a mouse and 44 px on touch; secondary buttons without border; three text sizes; the map slightly darker or lighter than the panels, so that these stand out. Contrast stays at WCAG AA in both themes.

**Narrow windows (under 900 px).** The parts are stacked as today; the right panel goes under the map and the strips wrap.

## Size

A project, in five phases. The user reviews once, at the end:

1. Look, top row, the three views and the matrix.
2. Left panel and the character's sheet at the right, shared with the layers panel.
3. "Aspecto" and the tools of places.
4. Fog and drawing strips and toolbox, player view.
5. Tutorial, README, documents, independent review, `.exe`.

It works on its own branch. `master` is not touched until the user says so.

## Left to the builder

Exact spacing, icons and shades; how the code is split, preferring to reuse `drawToolbox.js`, `modeFrame.js` and `layersPanel.js`; how the browser checks are adapted (many press buttons by the names and places of today).
