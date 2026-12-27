# The project

What the app is and how it works today. It replaces reading the designs one after another; their full text is in [history.md](history.md).

## What it is

Constelarol ("Mapa de relaciones" until 2026-12-27; `friends` inside, also in the data folder and the window messages, so that everybody keeps their lists): an app to keep the characters of a tabletop RPG (or any cast), how they relate, where they are and what is pending. The interface is in Spanish; code and documents are in English.

It is delivered as a single `dist/index.html` that opens by double click, and as a Windows `.exe`. As a guest it needs no server and no network. There can also be an account, on the page and in the `.exe` ([server.md](server.md)), whose roles are kept in the cloud. PC first; a phone layout is postponed.

## Features

**Roles.** Each role is independent, with its own characters, scenes, maps and missions. A guest has no limit of roles nor of characters; an account has those of its plan. The app opens on "Mis roles", a card for each one, the last changed first, with what it holds, when it changed and whether it lacks a file: open, create, rename, duplicate, export, import and delete. Deleting cannot be undone; without any role left, a guest gets an empty "Rol 1" and an account an empty page.

**Characters.** Name, color and free properties. Edited in its sheet, at the right. An eye in the list hides a character from the relation map only.

**Attributes.** An attribute of the role ("bando") has categories, each with a name and a color; a character has at most one per attribute, the same in every scene. Edited in "Archivo" > "Atributos…" (with a checklist to move many at once) and in the character sheet. "Colorear por", in the "Aspecto" box over both kinds of map, chooses the own color or an attribute for the maps, the character list, the player view and the PNG; it is saved with the role and is not an undo step. The box has a tick for each category: unticked, it gives no color (also saved with the role, not undone). Without category, or with it unticked, a character is almost transparent with a dashed outline; the dead stay gray. The search, the missions and the CSV read attributes like properties. Renaming one does not change the missions that ask for it, and an ended mission only marks what no longer exists.

**Matrix.** A relation from one character to another: a value from -10 to 10 and a type. "Igual en ambos sentidos" is on by default.

**Relation map.** "Generar mapa" lays the characters out by their relations (Fruchterman-Reingold; Barnes-Hut above 300 characters). Nodes have one size; lines show the relation (blue positive, red dashed negative, thicker is stronger). Nodes can be dragged.

**Fading far lines.** "Atenuar lejanas" draws long lines fainter, as much as a slider says (10 to 90 %), with its own choice for "Relaciones" and for the physical maps; it belongs to the app, not to the role. Far is measured on each map, between its short lines (10th percentile) and its long ones (90th). In "Relaciones" the strength protects a line, by the stronger of its two directions, and 10 or -10 never fades; on the physical maps only the distance counts. Lines of a selected character, found by a search or changed ("Ver cambios") are in full. The player view and the PNG follow it.

**Search and locate.** By name, property, attribute or relation type, with an optional name and value (`Ana enemigos`, `amigos 5`). A word that is both a relation type and a name, value or category finds all of them; a property with its value (`facción aliados`) finds only that. What does not match is dimmed. Under the box a list offers what the list of characters holds: attributes, properties and relation types when it is empty; the values of a chosen property, with how many have each; and values, types and characters while typing (50 of each at most). "Localizar" shows a character on the map on screen; from the matrix, on "Relaciones".

**Timeline.** Each scene is an independent page with its own relations, statuses, maps, positions, fog and drawings: editing one never changes another. Properties belong to the character, not to the scene. "Ver cambios" highlights what differs from the previous scene.

**Statuses.** "Muerto" is fixed (the character turns gray); others have a name, symbol and color.

**Physical maps.** Maps in an order the user chooses, with layers (shown or hidden, each with an opacity from 10 to 100 %), an optional PNG background per layer (up to 20 MB, reduced to 4096 px per side, 300 MB per role), places (polygon, rectangle, circle, pin) that nest, characters placed on them, groups, and relation lines on request. A full zone shows a counter. "Aplicar ... a las siguientes" copies a place, a layer or a map to the later scenes and asks where they differ.

**Drawing.** Per layer and scene: brush, line, rectangle, circle, polygon, text, eraser, select, background color or none, and a guide grid. The size goes from 1 to 60 for brush and shapes, 5 to 100 for the eraser (its radius) and 10 to 96 for text, each remembered until the app closes; while the slider moves, a sample shows it on the map.

**Fog of war and player view.** Fog per layer and scene: cover or reveal with brush, rectangle, polygon or a place. "Oculto para jugadores" marks places, characters and statuses. "Vista de jugadores" shows the map without the fogged or hidden things; undo there cannot go back past entering it. Applying fog to later scenes spreads only revealed areas.

**Missions.** A reminder at a place of a map, with requirements on character properties and attributes ("al menos", "igual a"; numbers as written in Spanish, `1.000` is a thousand and `1,5` has decimals). Its card shows who stands there in the scene on screen and who meets each requirement; it is closed by hand as completed or failed, keeping who was there and a note. Missions are not tied to a scene and players never see them.

**Cloud.** With an account the roles save themselves in it and are the same on any computer; see ["The roles of an account"](#the-roles-of-an-account).

**Files.** As a guest, "Guardar" downloads the open role as `.json` (format version 8; older versions load), as "Exportar…" does from its card. "Importar…", in "Mis roles", adds one and opens it. The role then counts as saved: in the `.exe` once the download ends, in a browser as soon as it starts, since the page is not told more. CSV import and export of characters. PNG export of the map on screen (from the matrix, the one of relations), always with the light palette.

**Also.** Undo and redo (60 steps, of the open role; Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z), dark mode, an example role on the first run, and a tutorial on opening the first role.

## The screen

The entrance comes first: log in, create an account, recover the password, or "Entrar como invitado". What is wrong is said before asking the server, and the answers do not tell whether an email has an account. The link of an email comes back to the page: one confirms the account and does not log in, the other asks for the new password. A guest, or somebody logged in, is not asked again on that computer; in "Mis roles" the button at the top says "Iniciar sesión" or "Mi cuenta" (email, plan, space used, copying the roles of the guest, "Cerrar sesión"). Entering or leaving an account loads the page again, so that nothing of one is in memory with the other.

The page is built with or without a project of accounts ([server.md](server.md)). Without one their forms are shown disabled, with a notice.

"Mis roles" covers the window while no role is open. The app stays below at its size, because the maps are measured, but `inert`: neither the keys nor the focus reach it. "‹ Mis roles" goes back to it, applying what was being typed in the sheet or in the matrix (what is refused, like a repeated name, keeps the role open), leaving the drawing or the fog and closing the sheet. A reload inside a role comes back to it.

Inside a role:

The map takes the window and the rest shows when it is needed. One top row: the menu bar (mouse and keyboard), the quick buttons "Guardar", ↶ and ↷, the notice "Sin guardar en archivo" or, with an account, the state of the saving (a dot under 1200 px), the three views and "‹ Mis roles". After the quick buttons goes the name of the role, left out under 1100 px. One view fills the center: "Relaciones", "Mapas" or "Matriz".

At the left, the search box and the list of characters. "+" opens the field for a new one; "‹" folds the panel, which is remembered. A click on a character opens its sheet at the right; one on the map only changes the character of a sheet already open, and "Ver ficha", in the right click menu of the map, opens it.

| Menu | Holds |
| --- | --- |
| Archivo | "Atributos…"; save `.json` (Ctrl+S); CSV import and export; PNG export; "Opciones" (theme, autosave, "Ver cambios") |
| Editar | "Deshacer", "Rehacer" |
| Ver | Zoom of the tab on screen; "Ver todas las relaciones", "Ocultar personajes…"; "Vista de jugadores" |
| Mapas | New, rename, delete map; layers, places, missions; apply the map to the later scenes |
| Ayuda | Tutorial |

Everything floats over a map in three rows, so nothing moves it: at the top, the map selector ("Generar mapa" and "Reorganizar" in "Relaciones") and, at the right, "Misiones", "Capas", "Vista de jugadores" and "Aspecto"; in the middle, the toolbox at the left (places, "Niebla" and "Dibujar") and the "Aspecto" box, closed at first, with "Colorear por" and "Atenuar lejanas"; at the bottom, the actions of what is selected, the hint and the zoom. While drawing or in the fog, a colored frame surrounds the map, the toolbox holds the tools of the mode, and a strip beside the map selector names the mode, holds its bar and leaves it, as Esc does once nothing is in progress. Players see neither the frame nor its name. On a narrow map the bars wrap and the toolbox lies in rows. A right click on the ground of a map offers a new map or a new layer.

The "Mapas y capas" panel, at the right of the map, lists the maps and their layers (the top one drawn over the others): choose, reorder with ▲ ▼ or by dragging with the mouse, show or hide, set the opacity, and under "⋯" rename, set or remove the background, apply to later scenes and delete. It and the character sheet share a place, one at a time: over the map or in a fixed column, as chosen with "Fijar" or in "Opciones"; below 900 px they go under the map. Fixed, the layers come back when the sheet closes. The player view never shows it.

## The roles of an account

- **Saving.** Each change is written on the computer within 2 s and sent to the cloud 10 s after the last one, every 30 s at most, and at once with "Guardar" (which makes no file; "Exportar…" does), on going back to "Mis roles" and on hiding the tab. By the name of the role: "Guardado", "Guardando…", "Sin conexión", "No se ha guardado en la nube" (the reason, on it and on the card) or "Sesión cerrada". Only one thing is asked to the server at a time; without connection it tries again after 10, 30 and 60 s and when it comes back.
- **Opening.** The cards show all the roles of the account; the content is downloaded on opening one, and stays on the computer. Without connection those already there open and can be changed. Deleting needs connection, unless the role was never sent.
- **Two computers.** Each save says which revision it comes from. A role without changes of its own is brought up to date, and it says so if it was open. With changes, it asks: keep both (one's own as a copy) or load the one of the cloud; if it was deleted there, save it again or delete it here. It can be left for later: then it is asked again only on "Guardar" or on opening the role. It is never asked in the player view.
- **Limits.** Those of the plan, as the server gives them. Adding over one is refused at once for characters, scenes, maps and roles. What is only known on saving (size, space) leaves the role on the computer, with the reason. A background may weigh 10 MB; it is stored with 3000 px per side and 2 MB at most, without changing the room it takes on the map.
- **From guest to account.** The roles of the guest are offered once per account and computer, and later in "Mi cuenta". They are copies.
- **Logging out** sends what is left, asks if it cannot (also about what another tab left unsent), and removes the copy of the account from the computer. A session that ends by itself removes nothing.

**In the `.exe`** it is the same page in a window of its own. What differs: the links of the emails open the published page in the normal browser, and then one logs in in the program; program and browser count as two computers; coming back to the window looks at the cloud, at most every 30 s. On closing it applies what is being typed, writes it on the computer and sends it, waiting 5 s at most: what could not go is sent the next time. It only asks if something could not be written on the computer. Turning Windows off does not wait. It does not update itself: a role of a newer version asks for the new program.

How it works inside: the store marks what is not in the cloud, and that mark is stored in the same operation as the change, so a cut never leaves one without the other. `cloud/sync.js` sends and brings; `role.cloudRevision` is the revision a role comes from. Before each save it notes a mark of the text, so that a save whose answer was lost is recognized as one's own and not taken for another computer's. Images go before the role that names them.

## Where the data lives

- Autosave to IndexedDB (database `friends`, version 5) on a timer: 1 minute by default, adjustable or off in "Opciones", only when something changed, never on close; also after "Guardar", on opening and leaving a role and after each action of "Mis roles". Opening a role alone is not a change to write, so that looking in a second tab does not stop the autosave of the first. Data of the first versions in `localStorage` is read once and never deleted. Each role keeps the date of its last change (`modifiedAt`), which the `.json` does not hold.
- The `.exe` keeps its data in `%LOCALAPPDATA%\friends`, apart from the browser's, the session included.
- An account has a database of its own, `friends-account-<id>`, with the same form, and in `localStorage` the list of its cards and its limits (`friends:cloud:<id>`). Both go on logging out.
- The session of the account is in `localStorage` (`friends:session`): the email and the keys of the session, never the password. Logging out removes it.
- The `.json` file is the safe copy, above all for a guest.
- When the autosave holds a damaged role, the others load and a raw copy of everything is kept in the database, once per state of the data. The app has no way to read it back.
- A newer build may upgrade the autosave and the file format; an older build cannot open either.

## How the code is organized

| Folder | Content |
| --- | --- |
| `src/model` | Data and rules, without DOM: roles, store, undo journal, scenes, maps, placement, fog, drawing, missions, files, autosave. |
| `src/layout`, `src/map` | Automatic layout, geometry and view transforms. |
| `src/ui` | Screens and canvas drawing, plain DOM. `places.js` is the "Mapas" view, with its painting in `placesPaint.js` and the image export in `placesExport.js`. |
| `desktop` | C# WinForms + WebView2 window that embeds the built page. |
| `tests`, `e2e`, `bench` | Unit tests, browser checks, measurements. |

Things to know before changing it:

- One runtime dependency, `@supabase/supabase-js`, only for the accounts. The page has a strict Content Security Policy: it can connect to the project of the accounts and frame the check against robots, and nothing else; without them, nothing. A guest sends no request.
- `role.relations`, `statuses`, `spots`, `groups`, `fog` and `secrets` point to the scene on screen.
- Map contents, fog, drawings and marks are never edited in place: a change makes a new object with a new id, which is what lets scenes share them and undo and autosave work.

## Code map

Every source file (tests aside) starts with a comment that says what it does; this is the index to find the right one.

| Where | Files |
| --- | --- |
| Start | `src/main.js` (startup, wires the views), `index.html`, `src/styles.css` |
| State and undo | `model/store.js`, `journal.js`, `history.js` |
| Accounts | `cloud/config.js` (the project and the check against robots), `cloud/session.js` (log in and out), `cloud/messages.js` (the errors of the server in Spanish) |
| Roles in the cloud | `cloud/sync.js` (when to send, bring and ask), `cloud/server.js` (what is asked to the server), `cloud/roleContent.js` (a role as the cloud keeps it), `cloud/images.js` (images as files, made to fit), `cloud/limits.js` (the limits of the plan and their texts), `ui/conflict.js`, `ui/saveState.js`, `ui/copyRoles.js` |
| Entrance and "Mis roles" | `ui/entrance.js` (log in or guest), `ui/robotCheck.js` with `check/index.html` (the check against robots, in a frame), `ui/legal.js` (links to the texts of `pages/`), `ui/account.js` ("Mi cuenta"), `ui/changePassword.js`, `ui/deleteAccount.js`, `ui/home.js` (the roles), `model/roleSummary.js` (texts and order of the cards) |
| Characters and relations | `model/role.js`, `attributes.js`, `edges.js`, `fading.js`, `statusView.js`, `search.js`, `suggestions.js`, `csv.js` |
| Scenes | `model/timeline.js`, `sceneNav.js`, `changes.js`, `apply.js` |
| Physical maps | `model/maps.js`, `placement.js`, `boardView.js`, `fog.js`, `drawing.js`, `missions.js` |
| Saving | `model/storage.js` and `autosave.js` (IndexedDB), `fileFormat.js` with `fileMaps.js`, `fileFog.js`, `fileDrawing.js`, `fileMissions.js`, `fileAttributes.js` (`.json`), `migrate.js`, `legacyStorage.js`, `settings.js` |
| Geometry and layout | `map/geometry.js`, `map/viewport.js`, `layout/force.js` |
| Screen: top and bars | `ui/topbar.js`, `roleFiles.js` (the `.json` of a role), `menuBar.js`, `viewMenus.js`, `contextMenu.js`, `timeline.js`, `search.js`, `suggestions.js`, `fadeControl.js`, `modeFrame.js`, `freeArea.js`, `options.js`, `theme.js`, `tutorial.js`, `loading.js`, `example.js`, `dom.js` (shared element and dialog helpers) |
| Screen: characters and relations | `ui/characters.js`, `characterSheet.js`, `leftPanel.js`, `characterDialogs.js`, `statuses.js`, `attributes.js`, `matrix.js`, `map.js`, `aspectBox.js`, `changeView.js` |
| Screen: maps tab | `ui/places.js`, `placesPaint.js`, `placesExport.js`, `layersPanel.js`, `placeTools.js`, `placeList.js`, `groups.js`, `drawTools.js`, `drawToolbox.js`, `drawPaint.js`, `fogTools.js`, `fogPaint.js`, `playerView.js`, `missions.js`, `applyDialog.js`, `imageImport.js`, `exportPng.js` |
| Server | `supabase/migrations/` (tables, rules and functions), `config.jsonc` (the one of this computer), `emails/`, `tests/`; explained in [server.md](server.md) |
| Building | `vite.config.js`, `tools/pages.js` (texts, headers and the check, beside the page), `tools/backup.js` |
| Outside the web app | `desktop/` (.exe), `tests/` (one file per module or topic), `e2e/run.js` (the app), `accounts.js` (the accounts, in a browser), `program.js` with `closeWindow.ps1` (the real window of the `.exe`) `accountPage.js` and `checkServer.js` (what the last two share), `bench/` |

## Build and test

See [README](../README.md) for the commands and [testing.md](testing.md) for what has been tested.
