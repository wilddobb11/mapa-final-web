# Progress

Current state and what is pending. The log of everything built up to 2026-12-24, phase by phase, is in [history.md](history.md#progress-log).

## Current state (2026-12-27)

- Everything planned is complete, approved and on `master`: first version, optimization, search, locate and accessibility, timeline and statuses, physical maps, fog of war with the player view, drawing tools, missions, the simpler interface (menu bar, redo) and the maps and layers panel. The user checked it by hand, the interface and the panel included (confirmed 2026-12-25).
- The code review of 2026-12-25 and all its fixes are on `master`; report in [code-review.md](code-review.md), entries below.
- The map-first interface is on `master` of this public repository, `mapa-final-web`, where the work goes on. Its history is that of the project with the email made anonymous, so the commit ids quoted in the documents are those of the private repositories. The user has not evaluated the interface yet. `friends` (private) is the backup without it. Design and plan in `docs/superpowers/`. `release/` holds its build; the previous one is kept in `.superpowers/backup/`, and the desktop zip still holds the previous one.
- In progress, on the local branch `cloud`: accounts and roles in the cloud, in five phases ([design](superpowers/specs/2026-12-26-cloud-accounts-design.md), approved). Phase 1, "Mis roles", is built ([plan](superpowers/plans/2026-12-26-my-roles.md)) and approved (user, 2026-12-26); entry below. [Plan of phase 2](superpowers/plans/2026-12-26-accounts.md), accounts, approved (user, 2026-12-27): the server, the session and the entrance are built and tested on a Supabase of this computer ([server.md](server.md)). Connected to the user's test project (`mapa-pruebas`) and published 2026-12-27; finished; the user created an account, went in and found it in order (2026-12-27). Phase 2 approved. [Plan of phase 3](superpowers/plans/2026-12-27-cloud-roles.md), roles in the cloud, approved and built (2026-12-27); entry below. The user pasted the second file of tables; published 2026-12-27. The user tried it, background on another computer included, and approved it (2026-12-27). [Plan of phase 4](superpowers/plans/2026-12-27-program-accounts.md), the Windows program with accounts, approved and built (2026-12-27); entry below. The user could not try the `.exe` yet and asked to go on (2026-12-27). The branch `cloud` was pushed at the user's request the same day. [Plan of phase 5](superpowers/plans/2026-12-27-public-opening.md), opening to the public: approved (user, 2026-12-27); tasks 1 to 4 built, entry below; task 5, the real project, is done with the user. The page is at <https://wilddobb11.github.io/mapa-final-web/>.
- Untried by the user: the items under "Review fixes", "Attributes", "Search suggestions", "Fading far lines", "Drawing interface", "Map-first interface", "Entrance and 'Mis roles'", "Accounts", "Roles in the cloud", "The `.exe` with accounts" and "Opening to the public" in [pending-checks.md](pending-checks.md).
- The desktop zip holds the build of 2026-12-26 with attributes, the search suggestions, the fading of far lines and the drawing interface, not run, and the test guide, whose sections 10 to 14 are untried.
- Attributes with colored categories (part 1 of 4), with the ticks of the color box, are on `master` and pushed (2026-12-26).
- Search suggestions (part 2 of 4) are finished, approved, on `master` and pushed (2026-12-26).
- Fading far lines (part 3 of 4) is finished, approved, on `master` and pushed (2026-12-26).
- The drawing interface (part 4 of 4) is finished, approved, on `master` and pushed (2026-12-26). The four improvements of this round are done.
- Where the work differs from its plans, it stays as approved (user, 2026-12-24).
- Left aside (user, 2026-12-24): checks of touch, a second screen and accessibility with real tools. Phone layout postponed.

## Opening to the public (accounts and cloud, phase 5, in progress)

- The public name is **Constelarol** (user, 2026-12-27); `constelarol.com` and `.app` had no owner that day, not bought. The page, the program (`Constelarol.exe`), the texts and the emails have it; the data folder and the inner names stay (`friends`).
- Built and tested on this computer: deleting the account; the check against robots, off until it has a key; privacy, terms and the two emails, in Spanish; the build of the real page and the backups ([server.md](server.md#the-real-page)).
- Decided on the way, not in the plan: the page of the check goes to an address of its own, since beside the page a frame could read the session; a computer that finds its account deleted closes the session and keeps what it had, out of sight; `VITE_CONTACT` and `VITE_DATA_PLACE` complete the texts, and the real page is not built without them; the program opens those texts in the normal browser.
- The user pasted the third file of tables in the test project (2026-12-27); checked from outside: closed without an account.
- The texts were made again after researching the rules ([privacy.md](privacy.md)): who is responsible, legal basis, companies, terms, rights, reports; and what has to be known before creating an account, under its button.
- The owner is in Colombia: its rules are in the texts too, with the authorization on creating the account. No notice of cookies: the page keeps none.
- Accounts are for people of 18 or more; the minimum of the password stays at 8; the most used ones are refused, and "Mi cuenta" changes it (user, 2026-12-27).
- Now: the page on GitHub Pages, with the test project, is for others to evaluate (user, 2026-12-27). For them to create accounts the confirmation of the email has to be turned off there: Supabase only writes to the members of the project. Tried on this computer: the account is created and goes in at once.
- Waiting for the user, who needs time for it: name, address and telephone of who is responsible; the contact email, a new one.
- Next: task 5, with Cloudflare as the closing step; the independent review before opening.

## The Windows program with accounts (accounts and cloud, phase 4, 2026-12-27)

- The `.exe` logs in like the page and has the same roles; a guest finds their lists as they were. What differs in a window: [project.md](project.md#the-roles-of-an-account).
- Decided on the way, not in the plan: the variables of WebView2 do not change the data folder of a program that sets it, so the checks build a copy of the program with another one, and what is delivered has nothing for tests; coming back to the window looks at the cloud, since a window is not hidden as a tab is.
- It is built with the test project: not for handing out until phase 5. The user wants the program apart: its file is neither in the repository nor on the page.
- Next: phase 5, opening to the public.

## Roles in the cloud (accounts and cloud, phase 3, 2026-12-27)

- With an account, "Mis roles" shows the roles of the cloud on any computer; they save themselves, images included, and go on without connection. How it works: [project.md](project.md#the-roles-of-an-account); the server, [server.md](server.md).
- Decided on the way, not in the plan: a role naming an image that is not in the server is refused, and only files nothing uses can be removed; images are made to fit when uploaded; an account cannot be used in a browser that keeps nothing; "Guardar" may interrupt the typing to ask, the automatic saves do not; the review was made before asking the user for the second file of tables.
- Next: phase 4, the Windows program with accounts.

## "Mis roles" (accounts and cloud, phase 1, 2026-12-26)

- The app opens on "Mis roles": a card per role to open, create, rename, duplicate, export, import and delete. Roles stay on the computer as before; those of earlier versions open as they are.
- The entrance, brought forward from phase 2 at the user's request, with the accounts disabled instead of a false log in: the page is public and somebody could type a real password.
- Decided on the way, not in the plan: opening a role saves at once; leaving with something refused keeps the role open; the name of the role is not shown under 1100 px; the date of the last change is left out when undo is compared.
- Followed by phase 2, accounts, which enabled the entrance on the page; in the `.exe` it stays disabled until phase 4.

## Pending: looks, for a future update (user, 2026-12-23)

Both are solved in the map-first interface (measured 2026-12-26):

1. With a place selected, the hint line appeared above the map and moved its content down about 30 px. It floats over the map now.
2. At 1366 px wide and under about 450 px high the map had no height. At 450 px it has 360.

## Pending: minor faults, not fixed (audit and reviews, 2026-12-23)

Reported by the reviewers and not rechecked by Claude unless said:

1. Fog applied to other scenes can make the file very large with hundreds of strokes.
2. A background image that cannot be decoded gives no warning and breaks "Exportar PNG".
3. Entering the same name again adds an empty undo step.
4. A small new map opens zoomed out, without names.
5. A very long eraser scribble over 1000 marks takes up to 0.8 s on release (measured).

From the missions review (2026-12-23):

6. Very long words overflow the mission dialogs, as in "Lugares".
7. A hand-edited file can hold a non-number "al menos", or participants on a pending mission.
8. The focus goes to the page after deleting the last mission in a list with no maps.
9. Mission marks cost about 2 ms a frame at 2000 characters, even without missions.

From the review of the code review fixes (2026-12-25):

10. About 200,000 characters on one pin overflow the call stack (`boardView.js`).
11. In the `.exe`, changing scene between "Guardar" and the end of the download leaves the list marked unsaved.

From the attributes review (2026-12-26):

12. At 360 px the unfolded color box covers part of the message of an empty map, and the buttons of a selected place cover its last lines when it has many categories. On `map-first`: only while "Aspecto" is open, about 7 px of the message.
13. Assigning 20,000 characters at once takes about 2 s (5,000: 0.2 s).

From the search suggestions review (2026-12-26):

14. A change of the list while the suggestions are open unmarks the marked one; no ordinary way to reach it was found.

From the review of the fading of far lines (2026-12-26):

15. In some narrow windows (seen at 480 and 900 px) ticking "Atenuar lejanas" in "Relaciones" adds a line to the bar and moves the map 36 px. Solved on `map-first`: the control is in "Aspecto", over the map.
16. With ten or more towns of the same size, all related, the shortest lines between towns do not fade; with one big town and a single far character, the longest lines inside the town fade like theirs. Both follow from the agreed measure.

From the drawing interface review (2026-12-26):

17. In windows about 900 to 1000 px wide and 500 px high, the map is too low for the toolbox: at 900 x 500 almost none of it shows. On `map-first` the tools lie in rows there: one row shows and the rest scrolls.
18. Holding Enter down on "Dibujar" or on "Salir (Esc)" enters the mode again and can leave brush marks (older than this work).

## Pending: accessibility gaps

Not fixed, the user's decision; detail in [history.md](history.md#accessibility-audit): moving nodes and panning the relation map need dragging; no text version of the layout; the matrix is one Tab stop per cell and is not exposed as a table; the mission screens have not been audited.

## Entries

New work is recorded here, one short entry per phase, newest at the bottom.

```markdown
## Name, phase N - date - approved by user: yes/no

**Built:** files and purpose.
**How:** key decisions and anything that differs from the plan.
**Checks:** commands and results; checks by hand and who confirmed them.
```

## Documentation reorganization - 2026-12-24 - approved by user: yes (2026-12-24)

**Built:** `docs/project.md` (new) and `docs/history.md` (new: source specification, 10 designs, 8 plans, progress log and accessibility audit, kept whole); `test-guide.md` moved into `testing.md`; `CLAUDE.md` and the index point to the new places.
**How:** the designs, plans, audit, test guide and specification were removed as separate files; `history.md` was generated from them, changing only heading levels.
**Checks:** every line of the removed documents was looked for in the new ones.

## Interface, phase 1: redo - 2026-12-24 - approved by user: yes

**Built:** `src/model/journal.js` (`revert` returns the opposite step), `src/model/store.js` (`redo`, `canRedo`, a second stack of 60); tests `redo.test.js`, and the random campaigns also redo. No screen yet.
**How:** a step keeps the scene it was made in and the one it ended in. In the player view redo reaches only what was undone there.
**Checks:** `npm test` 48 files, 690 tests; random campaigns 20 times longer, no failure; `npm run test:browser` 19/19.

## Interface, phase 2: top row and menu bar - 2026-12-24 - approved by user: yes

**Built:** `src/ui/menuBar.js` (new); `topbar.js` (menus "Archivo", "Editar", "Ayuda", quick buttons, Ctrl+S, Ctrl+Y, Ctrl+Shift+Z); `theme.js` and `options.js` (the theme is chosen in "Opciones"); `styles.css` (one top row, lower rows in the left panel).
**How:** as designed. The tutorial and the README still name the old places until phase 4.
**Checks:** `npm test` 690 tests; `npm run test:browser` 20/20 (new group: menus by keyboard, redo, Ctrl+S). The missions check now zooms out instead of in: with the taller map, zooming in left its mark off screen. Screenshots at 1366 x 768 (8 characters in sight) and 360 px (the menu stays inside the window).

## Interface, phase 3: "Ver", "Mapas" and the bars over the maps - 2026-12-24 - approved by user: yes

**Built:** `src/ui/viewMenus.js` (new, the two menus); `places.js` (one bar per mode with the map selector, floating zoom and selection buttons), `map.js` (floating zoom), `playerView.js` ("Rehacer"), `drawTools.js`, `topbar.js`, `main.js`, `styles.css`.
**How, apart from the design:** the button that deletes the selected drawing floats with the selection ones, as "Borrar trazo": in the drawing bar it wrapped the bar and moved the map under the pointer. The text of a list without maps says to create one by right click or from "Mapas". Asked by the user during the review: a right click on the ground of a map offers "Nuevo mapa…" and "Nueva capa…", and on a list without maps "Nuevo mapa…".
**Checks:** `npm test` 690 tests; `npm run test:browser` 22/22 (new groups for every moved action and the right click); a matrix check that failed now and then was a fault of its own `click` helper (it found the cell and clicked it in two steps, and the grid was redrawn in between: 8 of 150 clicks, 0 of 150 in one step); screenshots at 1366 x 768 and 360 px, player view included.

## Interface, phase 4: texts, independent review and closing - 2026-12-24 - approved by user: yes

**Built:** tutorial, README, `docs/project.md` and the test guide name the new places (guide section 8 added); a tick in "Ver" now sits at the right; `.exe` rebuilt.
**Independent review** (whole branch), fixed: Ctrl+S in the matrix editor saved the file without what was typed there and showed it as saved; holding Enter on a menu title ran its first item again and again; the right click offered the map menu in the middle of a shape and on a mission mark; a redone new map was not shown; a tap on another title closed the menu; an open menu stayed while the page scrolled; "Ver" offered zoom without a map.
**Left as it is:** a right click on a place also offers "Nuevo mapa…" and "Nueva capa…" (a place can fill the whole map).
**Checks:** `npm test` 690; `npm run test:browser` 23/23 (the new checks fail without their fixes; the touch fix has no check); axe in both themes, one known best-practice note (context menu outside a landmark).
**Closing:** design and plan moved into `history.md`.

## Layers panel, phase 1: data - 2026-12-24 - approved by user: yes

**Built:** opacity per layer (10 to 100 %) in the map's view; `moveMap`; file format 7; "faded" is read as 35 % from older files and autosaves. The "Capas" window and the player view work as before on top of it.
**How, apart from the design:** the autosave database keeps its version: an older build reads it and only ignores the opacity.
**Checks:** `npm test` 702 (tests first: they failed before the code); random campaigns 20 times longer; `npm run test:browser` 23/23.

## Layers panel, phase 2: the panel - 2026-12-24 - approved by user: yes

**Built:** `src/ui/layersPanel.js` (new) in place of `layers.js` (removed); "Capas" button over the map, "Ver" > "Panel de capas", "Mapas" > "Capas…", "Fijar" / "Soltar" and "Opciones"; the context menu can show disabled items.
**How:** as designed. A fixed panel narrows the map without changing its zoom: "Ajustar" centres it again. Dragging is phase 3; the tutorial and README are phase 4.
**Checks:** `npm test` 704; `npm run test:browser` 24/24 (new group for the panel); screenshots at 1366 and 360 px.

## Layers panel, phase 3: dragging - 2026-12-24 - approved by user: yes

**Built:** in `layersPanel.js`, drag a layer by its name within its map, or a map among the maps; a line shows where it will go; Esc gives it up; ▲ ▼ remain for the keyboard and touch.
**Fixed, from phase 2:** with the focus on a layer's radio button, Ctrl+Z and Ctrl+Y did nothing (taken for a text field).
**Checks:** `npm test` 704; `npm run test:browser` 25/25, three runs (new group for dragging).

## Layers panel, phase 4: texts, independent review and closing - 2026-12-24 - approved by user: yes

**Built:** tutorial, README, `docs/project.md`, the test guide (section 9) and pending checks name the panel; `.exe` rebuilt.
**Independent review**, fixed: removing the "Capas" window had also removed the styles its classes gave to other dialogs ("Lugares", "Misiones", "Poner en…" and others); "Capas…" and "Nueva capa…" did not show the layer of a collapsed map; Esc closed the dropdown only with the focus inside; Esc during a drag could still choose what was under the pointer; closing a panel that started fixed lost the focus; a drag now scrolls a long panel.
**Left as it is:** moving the opacity slider redraws every view at each step (about 50 ms a step with 2000 characters).
**Checks:** `npm test` 704; `npm run test:browser` 26/26 (the new checks fail without their fixes; the scrolling drag has no check); axe in both themes, one known best-practice note.
**Closing:** design and plan moved into `history.md`.

## Comments and code map - 2026-12-25 - approved by user: yes (2026-12-25)

**Built:** file headers and function comments in `src/`, `desktop/` and `bench/generate.js`; code map in `docs/project.md`; two lines in `CLAUDE.md`. On branch `comments`.
**How:** only comment lines changed in code; every new comment was then checked against its function body and the wrong or vague ones corrected. Trivial helpers are left without comment.
**Checks:** `npm test` 704; the built `dist/index.html` is byte for byte the same as before; `dotnet build desktop` with no warnings. `npm run test:browser` not run, the built page being identical.

## Code review fixes, phase 1: medium findings - 2026-12-25 - approved by user: yes

**Built:** `model/missions.js` (mission numbers read `1.000` as one thousand; "igual a" matches equal numbers), `model/storage.js` (an unchanged damaged autosave is not copied again); report `docs/code-review.md`.
**How:** tests first. The user decided not to add a way to download the backup copies.
**Checks:** `npm test` 707; `npm run test:browser` 26/26.

## Code review fixes, phase 2: low findings - 2026-12-25 - approved by user: yes

**Built:** startup errors logged and shown; in the `.exe` a list counts as saved when its download ends (a browser does not tell, so there nothing changed); large drawings no longer overflow the stack; only memory errors reported as such.
**How:** tests first. A subagent reviewed all the changes; three small faults it found were fixed.
**Checks:** `npm test` 711; `npm run test:browser` 28/28; `dotnet build desktop` with no warnings; a temporary copy of the `.exe`, with its own data folder, marked a list saved after its download.

## Code review fixes, phase 3: maintenance - 2026-12-26 - approved by user: yes

**Built:** `ui/placesPaint.js` and `ui/placesExport.js` (out of `places.js`), `ui/dom.js` (shared element, dialog and arrow helpers). Merged into `master`.
**How:** code moved, no change in behavior.
**Checks:** `npm test` 711; `npm run test:browser` 28/28, also after the merge; same pixels and dialog HTML as before on a test map; no undefined names (eslint, run outside the project).

## Attributes, phase 1: data - 2026-12-26 - approved by user: yes

**Built:** `model/attributes.js` (attributes, categories, assignment, counts, a character's color and its properties with attributes), `model/fileAttributes.js` (file version 8), undo in `journal.js`, `store.setColorBy`. No screen yet: the app looks the same.
**How:** tests first. A new category takes a default color not used yet in its attribute. Deleting the attribute chosen for the coloring goes back to the own color, and undoing the deletion brings the coloring back. The autosave database keeps version 5.
**Note:** a file saved from this branch is version 8 and does not open in the current `.exe`.
**Checks:** `npm test` 763; `npm run test:browser` 28/28; random campaigns, now with attribute edits, 240 long ones.

## Attributes, phase 2: editing - 2026-12-26 - approved by user: yes

**Built:** `ui/attributes.js`: the "Atributos" window ("Archivo" > "Atributos…"), its "Personajes…" checklist, and the section "Atributos" of the character editor. The maps do not use the colors yet (phase 3).
**How:** browser checks first. Names and colors are edited in place; the checklist changes nothing until "Aceptar", which is one undo step. The default colors of categories now come in an order that keeps similar ones apart.
**Checks:** `npm test` 764; browser groups 30/30 (two new: the whole flow with the mouse, and by keyboard only at 360 px with odd names); screenshots seen in both themes.

## Attributes, phase 3: colors - 2026-12-26 - approved by user: yes

**Built:** `ui/colorBox.js` (the box "Colores" over both maps: "Colorear por", categories with counts, "Editar atributos…", foldable); both map models and the list dot take the color from `colorOf`; without category, a faint fill with a dashed outline (`drawDisc` in `map.js`, used by both painters). The example in the "Atributos" window is now "bando" with "Aliado" and "Enemigo" (asked by the user).
**How:** tests first. The box hides in the fog and drawing modes, as the drawing design says, and in the player view. `createColorBox(store)` returns only its element: it follows the store by itself. Under 40 rem of map it goes below the floating buttons.
**Known:** unfolded, the box can cover characters at the top left after "Ajustar".
**Checks:** `npm test` 768; browser groups 34/34 (four new: pixels of both maps, player view and PNG, list dot, deleted attribute and undo, folding; 32 long categories at 1366, 1000 and 360 px); screenshots in both themes; 2000 characters all related to each other: a frame takes the same with an attribute (165 ms) as with the own color (170 ms).

## Attributes, phase 4: search, missions and CSV - 2026-12-26 - approved by user: yes

**Built:** the search and the mission requirements read attributes as properties (`withAttributes` in `model/attributes.js`), and the mission form offers their names; in a CSV, the first column named like an attribute assigns its categories, creating the missing ones, and the export writes one column per attribute.
**How:** tests first. A row skipped on import creates no category. Characters already in the list are still skipped, so a CSV does not change their categories.
**Decided by the user:** renaming an attribute or a category does not change the missions that ask for it by its old name; it is easier to redo the mission.
**Checks:** `npm test` 781; browser groups 35/35 (one new, through the three parts).

## Attributes, phase 5: closing - 2026-12-26 - approved by user: yes

**Built:** an ended mission keeps what it asked for and marks what the list no longer has, "(ya no existe en la lista)" (asked by the user); tutorial, README, `docs/project.md`, test guide section 11 and pending checks; `release/` rebuilt.
**Independent review** (one subagent, whole branch): no critical fault, no data loss. Fixed, tests first: a category named like a relation type ("Enemigo" and "enemigos") was not found by the search; now `enemigo` gives both and `bando enemigo` only the category; free properties keep reading as before. A refusal in the "Atributos" window stays in sight when scrolled down; adding a category no longer erases a name being typed under another attribute. Left: pending faults 12 and 13.
**Checks:** `npm test` 784; browser groups 36/36; `npm run bench` with no failed step; a temporary copy of the `.exe`, with its own data folder, created an attribute, assigned three characters and colored the map.

## Attributes: a tick for each category - 2026-12-26 - approved by user: yes

**Asked by the user:** turn off the color of a category from the "Colores" box. Asked what the characters should look like, the user chose transparent, like those without category, not gone from the map.
**Built:** a tick by each category (none for "Sin categoría"); `role.uncolored` in the model, `sinColorear` in the file (still version 8; the builds of that version made before it ignore it). A view setting, like "Colorear por": saved with the list, not an undo step. Search, missions, CSV and counts do not change.
**Checks:** tests first; `npm test` 789; browser groups 36/36. `.exe` and desktop zip rebuilt with it.

## Search suggestions, phase 1: data - 2026-12-26 - approved by user: yes

**Built:** `src/model/suggestions.js`: what the search box will offer for a text (attributes, property names and relation types when empty; the values of a chosen name; values, types and characters while typing), at most 50 of each group. No screen yet.
**Changed in the search:** a free property or a character name with the same word as a relation type is found too, besides the relations; naming the property and its value ("facción aliados") asks for that alone, as with attributes. Names were not in the plan: without them, choosing the character "Rey Enemigo" could find nobody.
**How:** tests first. Names and values that differ only in accents or capitals are one. An attribute or category with nobody is not offered. The decisions on lines and fog are written in their designs.
**Checks:** `npm test` 800 tests, one of them trying thousands of suggestions of random lists: all find someone; browser groups 36/36.

## Search suggestions, phase 2: the list on screen - 2026-12-26 - approved by user: yes

**Built:** `src/ui/suggestions.js`, under the search box: it opens on a click, on typing or with the arrows, and floats over the page. Choosing a name lists its values; choosing anything else searches it. First Esc closes it, second clears.
**How:** an ARIA combobox: the focus stays in the box. At most half the window high, so the characters being filtered stay in sight. It does not open just by reaching the box with Tab (an arrow does), and is not shown when it would only offer what is already written.
**Checks:** `npm test` 800; browser groups 38/38 (two new: mouse and keyboard, and a long list at 360 px and in a low window); screenshots in both themes. Opening it with 1000 characters all related takes 0.4 s once after each change; with 2500 characters and 5 properties each, 0.05 s.

## Search suggestions, phase 3: closing - 2026-12-26 - approved by user: yes

**Built:** tutorial, README, `docs/project.md`, test guide section 12 and pending checks; `release/` and the desktop zip rebuilt.
**Independent review** (one subagent, whole branch): nothing critical. Fixed, tests first: since phase 1, `ana amigo` or `amigos 5` could lose their relations when an unrelated property held those letters ("mejor amigo: Mariana"); now only whole words count, and never when the rest is a character's name or there is only a number. A suggestion with a line break (from a CSV) found nobody. A very long value filled the list: two lines at most. Scrolling past the end of the list moved the page. Left: pending fault 14.
**Checks:** `npm test` 801; browser groups 38/38; 30,000 random searches against the search of `master`: relations are left out only for a property with its value, as agreed.

## Fading far lines, phase 1: the "Relaciones" map - 2026-12-26 - approved by user: yes

**Built:** `src/model/fading.js` (how faint a line is), `src/ui/fadeControl.js` (tick "Atenuar lejanas" and slider), in the bar of "Relaciones"; the choice is kept in the settings, apart for each map tab. The exported image follows it.
**How:** far is measured between the short and the long lines of the same map; the stronger direction protects a line, and 10 or -10 never fades. Lines of a selected character, found by a search or changed ("Ver cambios") are in full.
**Checks:** `npm test` 812 tests; browser groups 39/39, one new. With it off, the map is drawn as on `master` (compared pixel by pixel in both themes). Screenshots in both themes; the bar keeps its height, also at 360 px.

## Fading far lines, phase 2: the physical maps - 2026-12-26 - approved by user: yes

**Built:** the same tick and slider on the physical maps, with their own choice. Only the distance counts: a 10 fades too. The player view and the exported image follow it.
**How:** far is measured on all the lines between the characters drawn on the map, shown or not. Lines of a character picked with "Ver relaciones", found by a search or changed ("Ver cambios") are in full. Differs from the plan: the control floats at the bottom left of the map, because in the bar it took a second line at 1366 px; it hides with the fog and drawing tools and in the player view.
**Checks:** `npm test` 815 tests; browser groups 40/40, one new (two towns with every relation at 10: image, search, players, selection, changes). Time to draw a frame with every line shown, off and on: 200 characters all related, 74 and 76 ms; 1000 x 20, 75 and 78 ms; on "Relaciones", 55 and 57, 58 and 60.

## Fading far lines, phase 3: closing - 2026-12-26 - approved by user: yes

**Built:** tutorial, README, `docs/project.md`, test guide section 13 and pending checks; `release/` and the desktop zip rebuilt.
**Independent review** (one subagent, whole branch): nothing critical. Fixed, tests first: with the layers panel fixed and a window of 900 to 1170 px, the bar of the selection covered the control, or the control had no room; on the physical maps the lines passed by by a search were faded twice, almost to nothing. Left: pending faults 15 and 16.
**Checks:** `npm test` 815 tests; browser groups 48/48; screenshots at 900, 1100 and 320 px. The page inside the `.exe` is the current `dist/index.html`, and the zip holds that `.exe`; it has not been run.

## Drawing interface, phase 1: frame and exit - 2026-12-26 - approved by user: yes

**Built:** `src/ui/modeFrame.js`: a frame over the map, blue in "Dibujar" and orange in "Niebla", and a strip with the name of the mode and "Salir (Esc)", which takes the place of "Listo".
**How:** the strip floats at the top left, so that nothing moves. In the fog, Esc cancels the shape, then lets go of the tool, then leaves; held down it does one thing. Players see neither; the Esc that leaves their view goes back to the fog the master had, without leaving it too.
**Checks:** `npm test` 815 tests; browser groups 49/49, one new. Screenshots in both themes, at 360 px and at 900 px with the panel fixed: the strip covers no button.

## Drawing interface, phase 2: toolbox and size - 2026-12-26 - approved by user: yes

**Built:** `src/ui/drawToolbox.js`: the nine tools as icons in two columns, the color and a slider for the size, floating at the left of the map. The bar keeps the layer, its background, "Relleno" and "Cuadrícula", on one line at 1366 px.
**How:** brush and shapes (1 to 60), eraser (5 to 100) and text (10 to 96) remember their own size until the app closes, and start at the middle ones of before. While the slider moves, a sample at the center of the map shows the real size at that zoom. On a low map the toolbox scrolls. "Borrar trazo" goes at its right.
**Checks:** `npm test` 819 tests; browser groups 56/56, seven new: the toolbox (names, thickness against the sample, sizes remembered, a stroke that passes under it, the keyboard) and six window sizes where nothing covers anything. Existing drawing checks moved to a free part of the map, since the toolbox covers where they drew. Screenshots in both themes.

## Drawing interface, phase 3: closing - 2026-12-26 - approved by user: yes

**Built:** tutorial, README, `docs/project.md`, test guide section 14 and pending checks; `release/` and the desktop zip rebuilt.
**Independent review** (one subagent, whole branch): nothing critical. Fixed: with its scroll bar, the toolbox met "Borrar trazo" and scrolled sideways (the checks ran without scroll bars; now they have them); Esc left the mode with the "Capas" list still open over the map, or while typing in a text field or dragging a character from the list; the slider was too short to choose every size, now it takes the whole width. Tests seen failing first, but for the drag, which has none. Left: pending faults 17 and 18.
**Checks:** `npm test` 819 tests; browser groups 57/57. The page inside the `.exe` is the current `dist/index.html`, and the zip holds that `.exe`; it has not been run.

## Map-first interface - 2026-12-26 - approved by user: no (design approved; one review at the end, with the `.exe`)

**Built:** on the local branch `map-first`, not pushed at first, at the user's wish; since 2026-12-26 on `master` of `mapa-final-web`. One top row with the three views (the matrix fills the center); the list at the left, foldable; `src/ui/characterSheet.js`, the sheet of a character at the right, sharing its place and "Fijar" with the layers panel; "Aspecto" (`aspectBox.js`) with the colors and the fading; places and fog in icon toolboxes like the one of drawing; the bars of the modes in their strip; calmer look. No change in the data or the file format.
**How:** everything floats over the map in three rows that share the room, so no tool moves it; `src/ui/freeArea.js` fits a map in what they leave free. A name refused keeps the sheet open with the reason. In the matrix the sheet takes the place of the relation being edited, which comes back when it closes.
**Differs from the design:** Esc closes the sheet only while it lies over the map; fixed it stays, as the layers panel did.
**Independent review** (one subagent, whole branch): no data loss, nothing shown to players. Fixed, with checks: in an empty list the field closed after the first character; under 1100 px the sheet covered controls of the fog and drawing; the relation editor and the sheet together left no matrix; a map was fitted under the tools; a refused name was lost on closing with the mouse; the layers panel came up by itself after "Soltar"; and smaller ones of focus, touch sizes and names.
**Left:** at 360 px the bars still take about half of the map while drawing.
**Checks:** `npm test` 819; browser groups 71/71; screenshots at 1366, 1000, 900 and 360 px.
**Tests reviewed afterwards** (a second subagent, asked by the user, with all documents and comments checked): the browser checks take 25 s instead of almost 4 min; long lists had become slower to edit and are again as on `master`; figures in [testing.md](testing.md#map-first-interface-2026-12-26).
**The `.exe`:** `release/` rebuilt after the changes for long lists. A copy published from the same code and page, differing only in its data and downloads folders and a debugging port, was driven with the mouse and keyboard: a new list, relations, the sheet, a map with a place, drawing, fog, the player view, "Guardar", PNG, closing, reopening with the list there, "Cargar", and the question on closing with something just typed. All passed. The file in `release/` itself has not been run.

From the review of "Mis roles" (2026-12-26):

16. With `localStorage` blocked, the tutorial opens on every role.
17. The focus goes to the page after opening a role, and after exporting one of over 500 characters from its card.
18. Some warnings say "Usa «Guardar»" while in "Mis roles" the way is "⋯" > "Exportar…".
19. Duplicating a role with 300 MB of images takes as much memory again, and says nothing if it fails.
20. "Modificado hace un momento" does not move on while the screen stays open.
21. A name typed in "+" and not added is still there in the next role (older than this phase).

From the review of the accounts (2026-12-27):

22. "Mi cuenta" says "sin conexión" too when the account no longer exists.
23. With a very slow server, creating an account can wait 30 s, and logging out 15 s without a word.
24. A person already logged in who opens a confirmation link sees the log in form.

## Conditions written down for the next phases (2026-12-27)

- **Phase 3:** each save leaves the old copy in the database until it is cleaned, so the page must keep to its 10 s between saves, and the growth is to be measured. The page has to translate the codes of the limits and check a name of 200 characters. After deleting a role, its files are removed or tried again.
- **Phase 5:** check against robots before opening (200 invented emails in a day still close the registration); deleting an account must remove its files, which otherwise stay; own domain; emails in Spanish.
