# friends

Relationship map: per-role characters and relations shown as a node map. Single `index.html`; as a guest it needs no server. The interface is in Spanish.

```
npm install
npm run dev     # development server
npm test        # run tests
npm run test:browser   # build and check the page in headless Chrome
npm run build   # builds dist/index.html
```

Open `dist/index.html` directly in a browser (double click). Enter with "Entrar como invitado", or create an account ([docs/server.md](docs/server.md)) to have your roles in the cloud, the same on any computer. Published at <https://wilddobb11.github.io/mapa-final-web/>. "Mis roles" opens, with an example role the first time; opening the first role shows a tutorial.

Windows executable: `npm run build:exe` (needs the .NET 10 SDK) builds `release/Mapa de relaciones.exe`; double click it (needs the WebView2 runtime, included in Windows 11). It has the same accounts and roles as the page.

## Use

- "Mis roles" has a card for each role (a campaign, a cast). Press one to open it; "⋯" renames, duplicates, exports or deletes it. "Crear rol" and "Importar…" (a `.json`) add one. "‹ Mis roles", at the top right of a role, goes back.
- One view at a time fills the center: "Relaciones", "Mapas" or "Matriz", chosen at the top. The characters are at the left ("+" adds one, "‹" folds the list).
- Press a character to open its sheet at the right: name, color, statuses, attributes and properties. "Fijar" gives the sheet, and the layers panel, a column of their own; "×" or Esc closes it. The eye by the name shows or hides the character on the relation map.
- The menu bar holds the actions: "Archivo" (attributes, `.json`, CSV, PNG, "Opciones"), "Editar" (undo, redo), "Ver" (zoom, relations on maps, player view), "Mapas" (the physical map on screen) and "Ayuda" (tutorial). "Guardar", ↶ and ↷ are also beside it.
- With an account the roles save themselves a few seconds after each change, and "Guardar" does it at once; "Archivo" > "Exportar…" gives the `.json`. Without connection you can go on: it is sent when it comes back.
- Ctrl+S saves, Ctrl+Z undoes, Ctrl+Y or Ctrl+Shift+Z redoes.
- Each role has its own characters. Set relations in the matrix, from -10 (rejection) to 10.
- Each role has a timeline of scenes (bar at the bottom). A scene keeps its own relations and statuses; editing one never changes another. "Escenas" adds, copies, renames, moves and deletes them.
- Statuses ("Muerto" and your own) are set per scene in the character sheet and show by the name.
- "Ver cambios" highlights what differs from the previous scene; "Opciones" chooses in which views.
- "Archivo" > "Atributos…" creates attributes ("bando") with colored categories ("Aliado", "Enemigo") and says who is in each; the character sheet chooses them too. In "Aspecto", over the maps, "Colorear por" colors every character by its own color or by one attribute; untick a category there and its characters lose the color (they stay on the map); without category or unticked they look transparent, and the dead stay gray. Players see the same colors: mind which attribute is chosen.
- "Generar mapa" draws the map; press it again after adding, hiding or showing characters.
- "Atenuar lejanas", also in "Aspecto", draws the long lines fainter, as much as its slider says. In "Relaciones" strong relations fade less, and 10 or -10 never; on the physical maps, which have their own tick, only the distance counts. The lines of a selected character, those found by a search and, with "Ver cambios" on, those that changed stay in full. The player view and the PNG follow it.
- The search box filters the list and lights up the map: a name, property or attribute (`magia`, `edad 30`, `bando aliado`), or a relation type with an optional name and value (`Ana enemigos`, `amigos 5`). Press the empty box to see what can be searched (attributes, properties, relation types), or type to narrow it; choosing a property lists its values. Enter jumps between matches, Esc closes the list and then clears.
- Right click a character and choose "Localizar en el mapa" (or use "Localizar" in its sheet) to find it on the map.
- As a guest, "Guardar" downloads the open role, with all its scenes, as `.json`; "Importar…", in "Mis roles", adds it back as a new role.
- "Archivo" > "Importar…" (CSV) adds characters to the open role. Column `nombre` is required, `color` (hex) is optional, a column named like an attribute of the role gives the category (created if missing), other columns become properties.
- "Archivo" > "Exportar…" (CSV) saves the open role's characters (name, color, attributes, properties) as a `.csv` that "Importar…" reads back.
- "Exportar PNG" saves the map on screen as an image.
- "Mapas" holds physical maps: layers with an optional PNG background, places drawn as rectangles, circles, polygons or pins, and characters dragged from the list or placed with "Poner en…". Drag the background or use the arrow keys to move around; a right click on it offers a new map or a new layer. Characters can be grouped and show their relation lines on request. The "Capas" button opens the maps and layers panel (over the map or fixed): reorder with ▲ ▼ or by dragging, show or hide, set the opacity, and, under "⋯", rename, set the background or delete. Every scene keeps its own maps and positions; "Aplicar … a las siguientes" copies a place, a layer or a map (with its drawing) to the later scenes, asking where they differ.
- "Dibujar" draws each layer of a map by hand (brush, lines, shapes, text, eraser, background color or "Sin fondo"), scene by scene; "Seleccionar" moves or deletes what was drawn. The tools, the color and a slider for the size are in a toolbox at the left of the map; brush and shapes, eraser and text remember their own size until the app closes.
- "Niebla" covers and uncovers each layer of a map, scene by scene. A frame around the map, blue for "Dibujar" and orange for "Niebla", shows that the mode is on; "Salir (Esc)" or the Esc key leaves it. "Oculto para jugadores" (places, characters, statuses) and "Vista de jugadores" show the map without giving those away; "Salir" or Esc goes back.
- "Misiones" notes something pending at a place: "❗" marks it, its card shows who stands there and meets what it asks, and it is closed as "Completada" or "Fallida". Players never see them.
- "Opciones" chooses the light or dark theme; until you choose, the system setting is followed.
- As a guest, work is autosaved in the browser, but the `.json` file is the safe copy.
