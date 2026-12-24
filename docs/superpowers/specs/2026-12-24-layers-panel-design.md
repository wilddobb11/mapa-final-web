# Maps and layers panel: design

2026-12-24. Asked by the user after the simpler interface: a menu on the right side, dropdown or fixed as chosen in the settings, showing each map and its layers, with their drawing order, reordering, hiding, opacity and the related functions.

## Why

Layers can only be seen in the "Capas" window, which covers the map. After "Nueva capa…" nothing on screen shows that it exists.

## Goals

- See every map and its layers without leaving the map, and see the effect of each change at once.
- Reorder, hide and set the opacity of layers; reorder maps.

## Not included

- Several maps on screen at once: one map, its layers on top of each other (user's decision).
- Hiding a whole map. Dragging with touch (the phone layout is postponed).

## Approaches

- **A (chosen by the user):** the panel replaces the "Capas" window. One place for everything, visible next to the map; the rows must fit a narrow column.
- B: panel for viewing plus the window for the rest. Two places doing similar things.
- C: panel only to view, hide and set opacity. Smallest, but no reorganizing.

## The panel

On the "Mapas" tab, to the right of the map. Title "Mapas y capas".

```
Mapas y capas                 [Fijar] [×]
▾ Posada del Cruce              ▲ ▼  ⋯
     ● Planta alta              👁  ⋯
       ▲ ▼   Opacidad ▮▮▮▯ 75 %
     ○ Planta baja              👁  ⋯
       ▲ ▼   Opacidad ▮▮▮▮ 100 %
     [Añadir capa]
▸ Cueva                         ▲ ▼  ⋯
[Nuevo mapa]
```

- Maps in their list order. The one on screen is marked and open; pressing a map shows it; the triangle opens or closes its layers.
- Layers from top to bottom, the top one drawn over the others. The radio marks the layer worked on; choosing a layer of another map also shows that map.
- Eye: shown or hidden. Slider: opacity from 10 % to 100 % (hiding is the eye), applied to the layer's background, drawing, places and the characters on it, as "Atenuada" does today.
- ▲ ▼ and dragging with the mouse reorder layers within their map, and maps among themselves. A layer cannot be dragged to another map.
- Layer "⋯": rename, set or change background, remove background, apply to later scenes, delete. Map "⋯": rename, delete. Same confirmations and limits as today (the only layer of a map cannot be deleted).
- Unavailable actions are shown disabled.

## Dropdown or fixed

Chosen in "Opciones" ("Panel de capas": "Desplegable", the default, or "Fijo"), and with the "Fijar" / "Soltar" button of the panel. Remembered like the theme.

- **Desplegable:** closed until asked for; it lies over the right side of the map; "×" or Esc closes it and the focus returns to what opened it.
- **Fijo:** its own column; the map gets narrower; no "×".
- A "Capas" button at the top right of the map (by "Misiones") and "Ver" > "Panel de capas" (ticked when open) open and close it. "Mapas" > "Capas…" and "Nueva capa…" from the right click open it and leave the focus on the layer.
- Below 900 px wide it goes under the map in both modes.
- It stays usable while drawing or editing fog. The player view never shows it.

## Data

- Opacity and hidden belong to how a map is looked at, like "Atenuada" today: the same in every scene, outside "Deshacer", saved with the list.
- "Atenuada" disappears; a layer saved as faded loads at 35 % opacity.
- The `.json` format goes to version 7. Versions 1 to 6 still load; an older app cannot open a version 7 file.
- Reordering maps is new, undoable like the other map changes. Reordering layers stays as today (per scene, undoable).
- Player view and PNG export keep respecting opacity and hidden layers. The player view's own layer checkboxes keep working.

## Also changes

The "Capas" window is removed. Tutorial, README, `docs/project.md`, the test guide and the browser checks name the panel.

## Left to the builder

Module split, drag implementation, sizes and styles, and how the autosave upgrades.
