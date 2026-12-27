# Checks pending from the user

What has only been tried by Claude in headless Chrome, or not tried at all. To be checked by the user at the end. Add to it whenever something is delivered without the user trying it; tick what the user confirms.

Steps to follow, with sample files: [the test guide](testing.md#guía-de-pruebas-de-constelarol).

**Before trying on your own lists:** save them with "Guardar" first, in the build you use now. A newer build may upgrade the autosave or the file format, and an older build cannot open either.

## Physical maps, phases 6 and 7

- [x] "Aplicar lugar / capa / mapa a las siguientes": the questions, "Hacer lo mismo con las demás", one "Deshacer".
- [x] Deleting a place here and in the later scenes.
- [x] "Ver cambios": rings on those who moved.
- [x] "Exportar PNG" on both tabs.
- [x] The map of the example and the tutorial step.

## Fog and player view

- [x] Covering and revealing with each tool, on your screen.
- [x] "Vista de jugadores": nothing hidden is seen; leaving it.

## Drawing tools

- [x] "Dibujar": brush, line, rectangle, circle, polygon, eraser; color, width, fill.
- [x] A background color and "Sin fondo" over a lower layer.
- [x] "Seleccionar": move and delete; "Texto"; "Cuadrícula".
- [x] The drawing in the player view, under fog, and in the PNG.
- [x] "Aplicar capa / mapa" carrying drawings: the question for a different one, one "Deshacer".
- [x] A heavily drawn map: moving it and changing scene feel fluid.

## The `.exe` (`npm run build:exe`), builds up to 2026-12-24

The build of 2026-12-26 is untried: see the sections from "Review fixes" on.

- [x] It opens, keeps your lists and saves and loads files.
- [x] Right click to locate a character.
- [x] Shutting Windows down with unsaved changes warns.
- [x] The build of 2026-12-24 (Vite 8.4.6) opens, keeps your lists and saves and loads files. The boxes above were ticked on an earlier build.

## Missions

- [x] "Misiones": create, edit, delete; "Nueva misión" from "Lugares".
- [x] The card: who is there and who meets each requirement; "Completada", "Fallida", "Reabrir".
- [x] "❗" on the map: it opens the card; not seen by players nor in the PNG.
- [x] A place deleted or missing in a scene: "lugar no presente".
- [x] The note of a pending card is kept after "Cerrar" or Esc (checked 2026-12-24).

## New interface (menus and redo)

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 8.

- [x] The five menus, by mouse and keyboard.
- [x] ↶ ↷, Ctrl+Z, Ctrl+Y, Ctrl+S (also while typing).
- [x] Theme in "Opciones".
- [x] Right click on a map; buttons of a selected place or drawing over the map.
- [x] "Rehacer" in the player view.
- [x] The rebuilt `.exe` opens, keeps your lists and saves and loads files.

## Maps and layers panel

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 9. The user checked phase 2 in the browser (2026-12-24).

- [x] Dragging layers and maps with the mouse.
- [x] The rebuilt `.exe` with the panel.

## Devices and accessibility

The user chose to skip the unticked ones (2026-12-23) and to leave them aside (2026-12-24): not pending.

- [ ] Touch on a real device: maps, fog, drawing.
- [ ] Player view on a second screen.
- [ ] A screen reader; Windows high contrast; text zoom at 200 %.
- [x] A real map image as background.

## From the final review of the drawing tools

- [x] A white background: on a layer with none, press "Sin fondo" to give it the color in the swatch.
- [x] A very long brush stroke, without lifting, stays after release.

## Fixed after the audit

- [x] "Localizar" on a character of a full zone opens its list.
- [x] After "Guardar" and closing at once, the app reopens with what was saved.
- [x] A CSV exported by the app and imported again adds nothing.

## Review fixes

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 10.

- [ ] In a mission, ask "al menos" `1.000`: a character with 500 does not meet it, one with `1.500` does.
- [ ] In the `.exe` rebuilt on 2026-12-26, "Guardar" clears "Sin guardar en archivo" and closing does not ask.

## Attributes

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 11.

- [ ] Creating attributes and categories, and moving many characters at once with "Personajes…".
- [ ] "Colorear por" on both maps, the list, the player view and the PNG.
- [ ] Unticking a category in "Aspecto".
- [ ] The search, a mission and the CSV with attributes.
- [ ] A finished mission whose attribute was deleted.
- [ ] The `.exe` rebuilt with attributes opens your lists.

## Search suggestions

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 12.

- [ ] The list of the search box with the mouse and with the keyboard.
- [ ] A property with the same word as a relation type.

## Fading far lines

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 13.

- [ ] "Atenuar lejanas" in "Relaciones", with a strong and a weak long line.
- [ ] The same on a physical map, the player view and the PNG.
- [ ] The `.exe` rebuilt with it opens your lists.

## Drawing interface

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 14.

- [ ] The frame, "Salir (Esc)" and Esc in "Dibujar" and in "Niebla".
- [ ] The toolbox: every tool, the color and the slider with its sample.
- [ ] The `.exe` rebuilt with it opens your lists and your drawings.

## Map-first interface

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 15. On `master` of `mapa-final-web`; not in `friends`.

- [ ] The three views, the left panel ("+", folding, the eye) and the search.
- [ ] The character sheet: opening, typing and closing at once, "Fijar", with the layers panel.
- [ ] "Aspecto" on both maps.
- [ ] "Niebla" and "Dibujar" with their new toolbox and strip; the player view.
- [ ] The `.exe` rebuilt with it opens your lists.

## Entrance and "Mis roles" (phase 1 of accounts and cloud)

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 16. On the page <https://wilddobb11.github.io/mapa-final-web/>; code on the branch `cloud`.

- [ ] The entrance, going in as a guest.
- [ ] The cards: opening, creating, renaming, duplicating, exporting, importing, deleting.
- [ ] "‹ Mis roles" from each view and mode; a reload inside a role.
- [ ] The tutorial, with its texts on roles.
- [ ] The `.exe` rebuilt with it shows a card for each of your lists.

## Accounts (phase 2)

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 17, on the published page.

- [x] Creating an account with its email and logging in (user, 2026-12-27).
- [x] Logging out and in again (user, 2026-12-27).
- [ ] Recovering the password. Tried 2026-12-27: no email arrived. Cause not confirmed; probably the 2 emails per hour of Supabase, which the page does not tell ([server.md](server.md#the-accounts)).

## Roles in the cloud (phase 3)

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 18, on the published page.

- [x] Copying the roles of the guest on going in (user, 2026-12-27).
- [x] A role with a map and its image, made on one computer or browser and opened on another (user, 2026-12-27).
- [x] Going on without connection, and "Guardado" on coming back (user, 2026-12-27).
- [x] The same role changed in two places: the question (user, 2026-12-27).
- [x] Logging out and in again: the roles are there (user, 2026-12-27).

## The `.exe` with accounts (phase 4)

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 19.

- [ ] The new `.exe` opens and your lists are there as a guest.
- [ ] Logging in shows the roles of the page, and a change made in one appears in the other.
- [ ] Closing right after a change: it is on the page.
- [ ] Logging out: the lists of the guest are still there.

## Opening to the public (phase 5, in progress)

Steps: [test guide](testing.md#guía-de-pruebas-de-constelarol), section 20, on the published page.

- [x] The third file of tables pasted in the test project.
- [ ] Confirmation of the email off in the test project, and somebody else creating an account.
- [ ] "Mi cuenta" > "Cambiar contraseña…"; a well known password is refused.
- [ ] The privacy page and the terms, read.
- [ ] Deleting a test account; the lists of the guest stay.
