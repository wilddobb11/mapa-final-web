# Simpler interface: menu bar and redo (design)

2026-12-24. State: approved by the user.

## Intent

The interface has too many buttons at the same level: two rows at the top and up to four bars over a physical map. The user wants it simpler and friendlier, easy to understand like an office program, and adds "Rehacer".

## Goals and non-goals

- One row at the top, one row of tools over a map (plus the bars that appear with a selection or a mode).
- Every action that exists today is still reachable, by mouse and keyboard.
- Not included: new features other than redo and Ctrl+S, the organization of the left panel, the scene bar, the phone layout, a change of colors or typography.

## Approaches

- **Menus by object** (Lista, Archivo, Mapa): short, but unfamiliar.
- **Classic menu bar** (Archivo, Editar, Ver): familiar, but mixes the list with the map.
- **Chosen by the user:** the classic bar, with each menu grouped inside by what it acts on.

## Top row

```
Mapa de relaciones   Archivo  Editar  Ver  Mapas  Ayuda    [Guardar] [↶] [↷]    Lista: [Ejemplo ▾]
Sin guardar en archivo
```

The list selector stays visible: it says what is being worked on. "Guardar", ↶ and ↷ repeat "Guardar", "Deshacer" and "Rehacer" as quick buttons.

## Menus

A title in small text heads each group.

| Menu | Group | Items |
| --- | --- | --- |
| Archivo | Lista | Nueva…, Renombrar…, Borrar… |
| | Copia en archivo | Cargar…, Guardar… |
| | Personajes (CSV) | Importar…, Exportar… |
| | Imagen | Exportar PNG… |
| | Aplicación | Opciones… |
| Editar | | Deshacer (Ctrl+Z), Rehacer (Ctrl+Y) |
| Ver | Zoom | Acercar, Alejar, Ajustar |
| | En los mapas | Ver todas las relaciones (tick), Ocultar personajes… |
| | Jugadores | Vista de jugadores |
| Mapas | Este mapa | Nuevo…, Renombrar…, Borrar… |
| | Contenido | Capas…, Lugares…, Misiones… |
| | Escenas | Aplicar mapa a las siguientes |
| Ayuda | | Tutorial |

- "Opciones" holds the theme (claro / oscuro; the system one is followed until chosen), autosave and "Ver cambios".
- "Borrar" items are red. What cannot be done now is shown disabled.
- "Mapas" items act on the map on screen; chosen from the "Relaciones" tab, they first show the "Mapas" tab.
- Zoom acts on the tab on screen.

## Over the maps

- "Relaciones" tab: `Generar mapa | Reorganizar`.
- "Mapas" tab, one row: `[map ▾] | Seleccionar Polígono Rectángulo Círculo Chincheta | Niebla Dibujar`.
- "+", "−" and "Ajustar" float at the bottom right of the drawing, on both tabs.
- "Misiones" and "Vista de jugadores" stay floating at the top right.
- With a place or a character selected, its bar appears as today ("Editar lugar", "Borrar lugar", "Aplicar lugar", relations of the character). The permanent third bar disappears.
- The "Niebla" and "Dibujar" bars keep their buttons. The player view keeps its bar and hides the menu bar.

## Save shortcut

Ctrl+S does what "Guardar" does, also while typing (the field is applied first). It does nothing with a dialog open, during a loading screen or in the player view, where its file name prompt would show the list name.

## Left panel

Lower rows and tighter spacing, without moving anything, so the 8 characters of the example show at 1366 x 768.

## Right click on a map

Added by the user on 2026-12-24: on the ground of a map, "Nuevo mapa…" and "Nueva capa…"; on a list without maps, "Nuevo mapa…". Only with the place tools, never in the player view.

## Redo

- Gives back, one by one, what "Deshacer" took away, returning to the scene where it happened.
- A new edit empties it. It is emptied too by changing or deleting the list in use, like undo, and it is not saved.
- Same reach as undo: not creating, deleting or renaming lists, nor how a map is looked at.
- Ctrl+Y and Ctrl+Shift+Z, except while typing in a field or with a dialog open.
- In the player view a "Rehacer" button joins "Deshacer"; both reach only what was done there.
- How: while a step is reverted, what it overwrites is written down as the opposite step, and kept on a second stack of the same size (60).

## Behavior of the menu bar

Click or Enter opens a menu; with one open, pointing at another title opens it. Arrows move between menus and items, Enter chooses, Esc closes and returns the focus to the title. A click outside closes. It follows the WAI-ARIA menu bar pattern. On a narrow window the titles wrap to a second line.

## What else changes

The tutorial texts, the README and the browser checks name the new places. New tests for redo: each kind of undo step, and the random campaigns also redoing.

## Left to the builder

Spacing, the order of the code and the look of the menus, using the existing colors.
