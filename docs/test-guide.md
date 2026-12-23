# Test guide for "Mapa de relaciones"

Button names are written as they appear in the app, in Spanish. Tick each line as you go and note what you saw when something differs.

## Before you start

The new `.exe` uses the same data as the old one and upgrades it. After that, an older `.exe` cannot open it.

1. Open the new `.exe` and check that your lists are there.
2. Choose each of your lists and press **Guardar**. Keep those `.json` files somewhere safe.
3. Do the tests with the sample files, not with your own lists.

Sample files: `prueba-mapa.json` (load with **Cargar**) and `prueba-personajes.csv` (load with **Importar CSV**).

## 1. The four faults just fixed

- [ ] **Localizar in a full zone.** **Cargar** `prueba-mapa.json`, open the tab **Mapas**, right click "Guardia 2" in the list, **Localizar en el mapa**. Expected: a window lists the five guards.
- [ ] **Guardar and close.** Add a character, press **Guardar**, close the app at once, open it again. Expected: the character is there and "Sin guardar en archivo" does not show. (Autosave must be on in **Opciones**.)
- [ ] **CSV twice.** Press **Nueva**, then **Importar CSV** with `prueba-personajes.csv`. Expected: 5 characters, named Íñigo Peña, -5, =Sombra, @Corvus and Marta. Press **Exportar CSV**, then import the file you just exported. Expected: 0 added.
- A damaged autosave cannot be reproduced by hand; it was checked in the browser only.

## 2. The `.exe`

- [ ] It opens, shows your lists, and **Guardar** and **Cargar** work.
- [ ] Right click on a character locates it.
- [ ] With unsaved changes, closing the window asks first.
- [ ] With unsaved changes, shutting Windows down warns. Do it only with your work saved elsewhere.

## 3. Maps and scenes (sample list "Prueba", tab **Mapas**)

- [ ] Drag a character from one place to another; **Deshacer** puts it back.
- [ ] **◀ ▶** change scene. In "La alarma" one guard is marked dead.
- [ ] **Ver cambios** rings those who changed since the scene before.
- [ ] In the first scene move a place, then **Aplicar mapa a las siguientes**. Expected: it asks before overwriting, and one **Deshacer** reverts it all.
- [ ] Delete a place and accept deleting it in the later scenes too.
- [ ] **Exportar PNG** on both tabs: the image shows what the screen shows.

## 4. Fog and player view

- [ ] **Niebla**: cover and reveal with each tool.
- [ ] **Vista de jugadores**. Expected: no "Espía secreta", no "Pasadizo secreto", nothing under the fog. **Salir** returns.
- [ ] In the second scene ("La alarma") the fog covers "Celda". Expected: players see neither it nor its guards, and still see "Patio", Ana and Bruno.

## 5. Drawing (**Dibujar**)

- [ ] Brush, line, rectangle, circle, polygon and eraser; color, width and fill.
- [ ] A very long brush stroke without lifting stays after release.
- [ ] **Seleccionar** moves and deletes a mark; **Texto**; **Cuadrícula**.
- [ ] A background color, and **Sin fondo** to see the layer below. On a layer with none, pressing **Sin fondo** gives it the color in the box (the way to get white).
- [ ] The drawing shows in the player view, hides under fog and appears in the PNG.
- [ ] With much drawn, moving the map and changing scene stay fluid.
- [ ] Put a real map picture as background in **Capas**.

## 6. Other devices (if you have them)

- [ ] Touch: maps, fog and drawing.
- [ ] Player view on a second screen.
- [ ] A screen reader, Windows high contrast, text zoom at 200 %.
