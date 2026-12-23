# Checks pending from the user

What has only been tried by Claude in headless Chrome, or not tried at all. To be checked by the user at the end. Add to it whenever something is delivered without the user trying it; tick what the user confirms.

Steps to follow, with sample files: [test-guide.md](test-guide.md).

**Before trying on your own lists:** save them with "Guardar" first. This branch upgrades the autosave, and an older build cannot open it, nor a `.json` saved by this one.

## Physical maps, phases 6 and 7 (not reviewed yet)

- [ ] "Aplicar lugar / capa / mapa a las siguientes": the questions, "Hacer lo mismo con las demás", one "Deshacer".
- [ ] Deleting a place here and in the later scenes.
- [ ] "Ver cambios": rings on those who moved.
- [ ] "Exportar PNG" on both tabs.
- [ ] The map of the example and the tutorial step.

## Fog and player view

- [ ] Covering and revealing with each tool, on your screen.
- [ ] "Vista de jugadores": nothing hidden is seen; leaving it.

## Drawing tools

- [ ] "Dibujar": brush, line, rectangle, circle, polygon, eraser; color, width, fill.
- [ ] A background color and "Sin fondo" over a lower layer.
- [ ] "Seleccionar": move and delete; "Texto"; "Cuadrícula".
- [ ] The drawing in the player view, under fog, and in the PNG.
- [ ] "Aplicar capa / mapa" carrying drawings: the question for a different one, one "Deshacer".
- [ ] A heavily drawn map: moving it and changing scene feel fluid.

## The `.exe` (`npm run build:exe`; rebuilt on 2026-12-23 after the audit)

- [ ] It opens, keeps your lists and saves and loads files.
- [ ] Right click to locate a character.
- [ ] Shutting Windows down with unsaved changes warns.

## Devices and accessibility

- [ ] Touch on a real device: maps, fog, drawing.
- [ ] Player view on a second screen.
- [ ] A screen reader; Windows high contrast; text zoom at 200 %.
- [ ] A real map image as background.

## From the final review of the drawing tools

- [ ] A white background: on a layer with none, press "Sin fondo" to give it the color in the swatch.
- [ ] A very long brush stroke, without lifting, stays after release.

## Fixed after the audit

- [ ] "Localizar" on a character of a full zone opens its list.
- [ ] After "Guardar" and closing at once, the app reopens with what was saved.
- [ ] A CSV exported by the app and imported again adds nothing.
