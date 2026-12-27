# Testing record

Summary of the tests carried out. The detail of each phase (commands, tables, checks) is in [history.md](history.md#progress-log).

## How to test

| Command | What it does |
| --- | --- |
| `npm test` | Automated tests of the logic (Vitest). |
| `npm run build` | Builds `dist/index.html`. |
| `npm run test:browser` | Builds and checks the page in headless Chrome (`e2e/run.js`), several groups at the same time, each on an empty page of its own; what they save is not written to disk. |
| `npm run test:server` | Checks the server of this computer from outside: what each account can reach and every limit ([server.md](server.md)). |
| `npm run test:accounts` | The entrance with real accounts in headless Chrome, against the same local server, emails included. |
| `npm run test:program` | The real window of the Windows program, a copy with its own data, against the local server: closing, Windows shutdown, the same account in a browser. |
| `npm run test:backup` | A backup saved, the local server emptied and the backup put back: the same accounts, roles and images. |
| `npm run bench` | Times and memory of the model and layout on large generated roles (Node). |
| `npm run bench:browser` | Builds the page and measures the same on it in headless Chrome, temporary profile. |

Until the audit of 2026-12-23, the browser checks of each screen were one-off scripts run in headless Chrome with a temporary profile, not kept in the repository; since then `e2e/run.js` keeps a suite. No test used the user's real data.

## History

| Date | Milestone | `npm test` | Other checks |
| --- | --- | --- | --- |
| 2026-12-15/16 | First version, phases 0-8 | 1 to 185 | Browser checks; checks by hand by the user; review per task and of the whole project; `.exe` driven and checked. |
| 2026-12-20/21 | Optimization, phases 1-6 | 189 to 299 | Benchmarks before and after; six success criteria; final review; checks by the user with large samples. |
| 2026-12-21 | CSP and CSV export | 302 | No CSP violations in the built page. |
| 2026-12-21/22 | Search, locate, accessibility | 323 to 334 | Browser checks up to 2500 characters; accessibility audit; independent review. |
| 2026-12-22 | Timeline, phases 1-4 | 371 to 391 | Campaign measurements; database upgrade from the previous build; browser checks per phase. |
| 2026-12-22 | Timeline, phase 5 and deep review | 405 | Final review and stress tests (below); checks by hand by the user, approved. |
| 2026-12-22/23 | Physical maps, phases 1-7, reviews and audit | 447 to 504 | Sections below; phases 1-5 approved by the user. |
| 2026-12-23 | Fog and player view, phases 1-4 | 538 to 555 | Sections below; approved by the user. |
| 2026-12-23 | Drawing tools, phases 1-5 | 574 to 598 | Sections below; approved by the user. |
| 2026-12-23 | Audit of code, tests and process | 639 to 644 | Kept browser suite added; checks by hand by the user. |
| 2026-12-23/24 | Missions and the note kept on closing | 666 to 680 | 19 browser groups; independent review; checks by hand by the user, the note included. |
| 2026-12-24 | Vite 8.4.6 | 680 | 19 browser groups, `npm audit` clean; the `.exe` rebuilt, not run. |
| 2026-12-24 | Review of the project before new work | 680 | 19 browser groups, `npm audit` clean, nothing outdated in npm. |
| 2026-12-24 | Interface, phase 1: redo | 690 | 19 browser groups; random campaigns 20 times longer. |
| 2026-12-24 | Interface, phase 2: menu bar | 690 | 20 browser groups; screenshots at 1366 and 360 px. |
| 2026-12-24 | Interface, phase 3: "Ver" and "Mapas" | 690 | 22 browser groups; screenshots at 1366 and 360 px. |
| 2026-12-24 | Interface, phase 4: review and closing | 690 | 23 browser groups (12 full runs after fixing a flaky matrix check); axe in both themes; independent review. |
| 2026-12-24 | Layers panel, phase 1: data | 702 | 23 browser groups; random campaigns 20 times longer. |
| 2026-12-24 | Layers panel, phase 2: the panel | 704 | 24 browser groups; screenshots at 1366 and 360 px. |
| 2026-12-24 | Layers panel, phase 3: dragging | 704 | 25 browser groups, three runs. |
| 2026-12-24 | Layers panel, phase 4: review and closing | 704 | 26 browser groups; axe in both themes; independent review. |
| 2026-12-25 | Code comments and code map (comments only) | 704 | Built page byte for byte the same; `dotnet build desktop` with no warnings. |
| 2026-12-25 | Code review of the whole repository | 704 | 26 browser groups; `npm audit` clean, nothing outdated in npm. |
| 2026-12-25 | Code review, fixes of the medium findings | 707 | 26/26 browser groups; see [code-review.md](code-review.md). |
| 2026-12-25 | Code review, fixes of the low findings | 711 | 28/28 browser groups; "Guardar" tried in a temporary copy of the `.exe`; review by a subagent. |
| 2026-12-26 | Code review, maintenance notes (no change in behavior) | 711 | 28/28 browser groups; map, PNG, player view and dialogs identical before and after. |
| 2026-12-26 | Attributes, phases 1-5 and the ticks of the color box | 763 to 789 | 36/36 browser groups; independent review; section below. |
| 2026-12-26 | Search suggestions, phases 1-3 | 800 to 801 | 38/38 browser groups; independent review; section below. |
| 2026-12-26 | Fading far lines, phases 1-3 | 812 to 815 | 48/48 browser groups; independent review; section below. |
| 2026-12-26 | Drawing interface, phases 1-3 | 815 to 819 | 57/57 browser groups; independent review; section below. |
| 2026-12-26 | Map-first interface | 819 to 820 | 71/71 browser groups; independent review; a copy of the `.exe` driven; section below. |
| 2026-12-26 | "Mis roles" (accounts and cloud, phase 1) and the entrance screen | 825 to 840 | 83/83 browser groups; independent review; a copy of the `.exe` driven; section below. |
| 2026-12-27 | Accounts (accounts and cloud, phase 2) | 858 | 83/83 browser groups; 20 checks of the server and 11 of the entrance; independent security review; a copy of the `.exe` driven; section below. |
| 2026-12-27 | Roles in the cloud (accounts and cloud, phase 3) | 917 | 83/83 browser groups; 22 checks of the server; 22 of the accounts; independent review; a copy of the `.exe` driven; section below. |
| 2026-12-27 | The `.exe` with accounts (accounts and cloud, phase 4) | 923 | 82/82 browser groups; 22 checks of the server, 22 of the accounts and 8 of the real window; independent review; section below. |
| 2026-12-27 | Opening to the public (accounts and cloud, phase 5, tasks 1 to 4) | 938 | 82/82 browser groups; 24 checks of the server, 25 of the accounts, 9 of the real window and the backup; section below. |

## Final stress tests, 2026-12-22

29 test files, 405 tests passed; build 100.34 kB.

- **Benchmarks** (`bench`, `bench:browser`), dense 200-1000 and sparse 1000-5000 characters, campaigns of 150 scenes: no failures or page errors.
- **Random model test:** 600 runs, 7,637 undos, 14,218 autosaves reloaded and compared: no difference, no relation or status left for a missing character.
- **Long timelines in the built page** (150 scenes, 20 relations per character):

| Characters | Switch scene (median) | Save to file | Restore at startup |
| --- | --- | --- | --- |
| 100 | 17 ms | 0.3 s | 0.3 s |
| 300 | 17-25 ms | 0.8 s | 0.7 s |
| 1000 | 21-52 ms | 2.9 s | 2.0 s |

## Maps, Phase 1 (2026-12-22)

- `npm test`: 34 files, 447 tests. New: geometry, maps, placement, maps in the file and in the autosave.
- Independent review with random tests through the store and fake-indexeddb (150 runs): undo, failed saves, reload and file round trip matched.
- Measurements with large backgrounds: see the Phase 1 entry of the progress log.
- Not tested: a map screen (none yet), the `.exe`, a list above the file size limit.

## Maps, Phase 2 (2026-12-23)

- `npm test`: 36 files, 456 tests. Headless Chrome: maps and layers, PNG backgrounds, a JPEG and a truncated PNG refused, both tabs, 320 px.
- Not tested: a real map image, the `.exe`.

## Maps, Phase 3 (2026-12-23)

- `npm test`: 36 files, 461 tests. New: moving, reshaping and nesting of places.
- Headless Chrome, temporary profile: the four tools by mouse; rectangle and polygon by keyboard; select, move, reshape, undo, delete; list and rename; places kept per scene; 320 px and 360x700; no page errors.
- Not tested: touch on a real device, a screen reader, the `.exe`.

## Maps, Phase 4 (2026-12-23)

- `npm test`: 36 files, 467 tests. New: characters and counters on the board, `placeInto`, `matchSequence`.
- Headless Chrome, temporary profile: drag from the list and on the map, undo, "Poner en…" and "Quitar del mapa" by keyboard and menu, full zone counter, hidden per map, search and "Localizar" on both tabs (also behind a counter), no page errors.
- Not tested: dragging by touch, a screen reader, the `.exe`.

## Maps, Phase 5 (2026-12-23)

- `npm test`: 36 files, 472 tests. New: which lines a map draws, groups on the board, spacing of members taken out.
- Headless Chrome, temporary profile: "Ver relaciones", "Mostrar siempre", "Ver todas"; start a group, add by dropping and from its list, take out, move, undo; list menu per tab; search and Enter on a member; renaming a group and undoing it; earlier map checks rerun; no page errors.
- Not tested: touch, a screen reader, the `.exe`, many lines at once on a large cast.

## Maps, Phase 6 (2026-12-23)

- `npm test`: 37 files, 486 tests. New: `apply.test.js`; its rules were also broken on purpose (4 cases) and every break was caught.
- Headless Chrome, temporary profile, 30 scenes: nothing to do, add without asking, one undo, changed and deleted copies, cancel, mixed answers, "the rest" per kind, delete here and in the later scenes; earlier map checks rerun; no page errors.
- Found and fixed there: a declaration order error left the page without its interface; unit tests do not load the built page.
- Not tested: removing a layer from the screen with characters on it (model tested), many maps with backgrounds over many scenes, the `.exe`.

## Maps, Phase 7 (2026-12-23)

- `npm test`: 37 files, 492 tests. New: who moved on the maps, the export area, the map of the example.
- Headless Chrome, temporary profile: the example's map; "Ver cambios" rings; "Exportar PNG" on both tabs and on an empty map; checks of earlier phases rerun; no page errors.
- axe scan of the maps tab and its dialogs in both themes: four accessible names that did not contain their visible text were fixed. Left: the context menu is outside a landmark (moderate, as before).
- `npm run bench` and `npm run bench:browser`: no step failed. Edit, undo, pan, load and map generation at dense 1000 and sparse 5000 match the figures recorded at the optimization plan.
- Switching scenes with 100 characters, 150 scenes and 3 maps: about 18 ms on both tabs, with and without "Ver cambios" and all relation lines.
- After the final review: 496 tests; a headless check of the interrupted drag, the name focus and the held arrow (the drag one seen failing without its fix); earlier checks rerun; no page errors.
- Minor findings fixed later: 500 tests; headless check of the shape message, the hidden layer, the apply message and the lines after deleting the selected character; earlier checks rerun; no page errors.
- Not tested: touch, a screen reader, the `.exe`, a real map image.
- The eight changes the user approved after the audit: 504 tests; headless check of "Ajustar", arrow panning, labels, red buttons and the message to the `.exe`; earlier checks rerun; the desktop project compiles with no warnings. The `.exe` was then built (`npm run build:exe`) and not run. Not tried: a Windows shutdown with it.
- After the audit of code and documents: 501 tests; headless check of the loading screen over a dialog, the focus after deleting and the layer button names; earlier checks rerun; no page errors.

## Known limits

- The first autosave after loading a whole campaign pauses the window once without a loading screen: 1.2 s (500 characters x 150 scenes), 2.5 s (1000 x 150).
- Restoring 1000 characters x 150 scenes blocks the window for 1.7 s at startup.
- A fully related role of 1000 characters takes about 0.7 s per edit; removing a character there takes about 1.2 s.

## Fog, Phase 1 (2026-12-23)

- `npm test`: 40 files, 538 tests. New: fog model and applying it, fog and marks in the file and the autosave.
- Headless Chrome, temporary profile: autosave upgrade from the `maps` build; measurements in the progress log.
- Not tested: any fog screen (none yet), the `.exe`.

## Fog, Phase 2 (2026-12-23)

- `npm test`: 40 files, 541 tests. New: the shape each fog tool makes.
- Headless Chrome, temporary profile: every fog tool by mouse and by keyboard; cover and reveal; undo; a duplicated scene keeps the fog; applying to 30 scenes and one undo; upper layer over lower, hidden layer; characters stay put; light and dark; 320, 360 and 768 px high; earlier map checks rerun; no page errors. Switching scene with fog on screen: 35 ms for two frames.
- Not tested: touch, a screen reader, axe on the fog bar (Phase 4), the `.exe`.

## Fog, Phase 3 (2026-12-23)

- `npm test`: 41 files, 552 tests. New: what players see of a board; undo restricted to the view.
- Headless Chrome, temporary profile: a hidden character, a hidden status, a hidden place and a covered area; texts and colors drawn on the player canvas, from its first draw; no name visible in the page; undo and Ctrl+Z stop at entry; relations only when asked; Esc; keyboard; both themes; 320 and 360 px; axe on the player view in both themes, no violations; earlier map and fog checks rerun; no page errors.
- Not tested: touch, a screen reader, a second screen, the `.exe`.

## Fog, Phase 4 (2026-12-23)

- `npm test`: 41 files, 554 tests. New: a self-crossing polygon counts as painted; a brush ending where it began is one dab.
- `npm run bench` (heavy fog profile: 7.6 MB file, 123 ms save, 95 ms load) and `npm run bench:browser`, no errors.
- Headless Chrome, temporary profile: independent review's scenarios; repeated and held Enter and Esc stay in the player view; axe on the fog bar, character editor and place dialog, both themes, no violations; all earlier map and fog checks rerun; no page errors.
- Not tested: touch, a screen reader, a second screen, the `.exe`.

## Fog, open points (2026-12-23)

- `npm test`: 41 files, 555 tests. New: the fog of a deleted layer survives a save and a load (seen failing first).
- Headless Chrome, temporary profile: a faded layer hidden and shown in the player view stays faded, also after leaving in between.

## Drawing, Phase 1 (2026-12-23)

- `npm test`: 44 files, 574 tests. New: the drawing model (7 rules also broken on purpose, all caught), drawings in the file and in the autosave.
- `node bench/bench.js --only "drawings 100 x 150 scenes, 1000 marks per layer"`; headless Chrome, temporary profile: painting, changing scene, autosave write and restore; upgrade of an autosave written by the `fog` build.
- Not tested: any drawing screen (none yet), the `.exe`.
- Headless Chrome, afterwards: what is painted, pixel by pixel. A wide text was framed short; fixed (seen failing first), 575 tests.

## Drawing, Phase 2 (2026-12-23)

- `npm test`: 44 files, 583 tests. `npm run build` OK.
- Headless Chrome, temporary profile: the drawing bar by mouse and keyboard, player view, PNG, faded and hidden layers, both themes; earlier map and fog checks.
- How much the tests catch: 100 single-operator breaks at random in `src/model`, `src/map`, `src/layout` -> 86 caught. `src/ui` has no unit tests; its checks are headless scripts that are not in the repository.
- Not tested: the `.exe`, touch.

## Drawing, Phase 3 (2026-12-23)

- `npm test`: 44 files, 584 tests. `npm run build` OK.
- Headless Chrome, temporary profile: "Seleccionar", "Texto" and "Cuadrícula" by mouse and keyboard; PNG and player view without the grid.
- Not tested: the `.exe`, touch.

## Drawing, Phase 4 (2026-12-23)

- `npm test`: 44 files, 592 tests. New: drawings in "Aplicar a las siguientes".
- Headless Chrome, temporary profile, 30 scenes: applying the map and a layer with drawings; questions, one undo.
- What the user still has to check: [pending-checks.md](pending-checks.md).

## Drawing, Phase 5 and final review (2026-12-23)

- `npm test`: 44 files, 598 tests. `npm run bench`, `npm run bench:browser`: no step failed.
- axe on the drawing bar, the text tool and a selection, both themes: no violations.
- Independent review of the branch; its findings fixed (see the progress log); earlier browser checks rerun.
- Not tested: the `.exe`, touch, a screen reader, a second screen.

## Audit of code, tests and process (2026-12-23)

Done by Claude and, separately, by an independent reviewer. Nothing approved was changed.

- `npm test`: 45 files, 639 tests. New: `tests/random.test.js` (thousands of mixed edits; undo, file and autosave give the list back) and targeted tests for gaps found by breaking the code on purpose.
- Breaking the logic on purpose, one operator at a time (1179 breaks in `src/model`, `src/map`, `src/layout`): the earlier tests noticed 988 (84%); with the new ones, 1046 (89%). The rest are mostly checks of damaged files and records, geometry details, and changes with no visible effect.
- The random campaigns, run 50 times longer (`RANDOM_SCALE=50`): 800 campaigns, no failure.
- New kept browser suite, `npm run test:browser` (`e2e/run.js`): 15 groups; passed five times in a row.
- Coverage before the audit: about 45% of statements overall; `src/model` mostly 95-100% of lines, `src/ui` about 8% (the unit tests do not run the screens).
- Reviewer: random operations, about 20,000 altered files, database upgrades from versions 2-4 rebuilt from current data, random clicking in Chrome.
- Found and reproduced; fixed the same day with the user's authorization, each with a test seen failing first:
  1. "Localizar" (and Enter in the search) does not open the list of a full zone (broken by `e0dacb3`).
  2. "Guardar" then closing within the autosave minute: the app reopens with the older version and no notice. Autosaved before "Guardar": reopens marked "Sin guardar en archivo".
  3. One damaged list in the autosave: none of the lists is shown (a copy is kept, with no way in the app to get it back).
  4. CSV exported by the app and imported again duplicates names starting with `= + - @`.
- Reported by the reviewer, not rechecked: fog applied to other scenes can make the file very large with hundreds of strokes; a background image that cannot be decoded gives no warning and breaks "Exportar PNG"; entering the same name adds an empty undo step; a small new map opens zoomed out, without names.
- After the fixes: `npm test` 644 tests, `npm run test:browser` 18 groups, all passed. The sample files of the test guide were tried in headless Chrome.
- The `.exe`: a copy built with a temporary data folder opened, autosaved and kept the change after a restart. Closing with unsaved changes and Windows shutdown were not tried.
- Not tested: browsers other than Chrome, touch, a screen reader, a full disk, real databases of old versions.
- 2026-12-23: the user checked by hand the `.exe`, the fixes, maps, fog, player view and drawing: all confirmed. Skipped by the user: touch, a second screen, accessibility.

## Missions (2026-12-23)

- `npm test`: 47 files, 678 tests (new: `missions`, `fileMissions`, `missionMarks`, `markCentre`, the example's mission).
- `npm run test:browser`: 19 groups; the new one covers creating, the card, closing, reopening, undo, the mark (click, drag, corner handle) and that the PNG and the player view do not show it.
- Random campaigns with mission edits: 50 times longer before the review fixes, 20 times after; no failure.
- Screenshots of form, card and map at 1366 x 768, dark theme.
- Independent review of the branch; its two important findings fixed (see the progress log).
- Not tested: the `.exe`, touch, a screen reader, the light theme.

## Mission note kept on closing (2026-12-24)

- `npm test`: 47 files, 680 tests; `npm run test:browser`: 19/19 (the missions group now covers "Cerrar" and Esc); random campaigns 20 times longer.
- The user tried missions by hand before this change and approved them, and tried the note afterwards (2026-12-24).

## Attributes (2026-12-26)

- `npm test`: 50 files, 784 tests; browser groups 36/36 (new: the "Atributos" window with the mouse and by keyboard only, the color box by the pixels of both maps, the player view and the PNG, search, missions and CSV); random campaigns with attribute edits, 240 long ones after phase 1; `npm run bench` with no failed step.
- With the ticks of the color box, and a full check afterwards: 789 tests; browser groups 36/36; 240 long random campaigns. Lists made and autosaved with the build of `master` open in the new one with the same content, and its `.json` too; a file of the new one is refused by the old one with "Versión de archivo no soportada: 8.". The page inside the `.exe` and the desktop zip match the code byte for byte; no broken link in the documents.
- A subagent reviewed the whole branch and tried 19 broken files, 5,000 characters in the browser and the box at several widths.
- A temporary copy of the `.exe` with its own data folder: the attribute, its color and the unticked category were there after closing and reopening. The `.exe` of `release/` itself has not been run.

## Search suggestions (2026-12-26)

- `npm test`: 51 files, 801 tests, one trying thousands of suggestions of random lists (all find someone); browser groups 38/38, two new: mouse and keyboard, and a long list at 360 px and in a low window.
- A subagent reviewed the whole branch, with 45,000 random suggestions and the list at five window sizes. 30,000 random searches were compared with the search of `master` after its fixes.
- The `.exe` rebuilt with them has not been run.

## Fading far lines (2026-12-26)

- `npm test`: 52 files, 815 tests; browser groups 48/48, ten new: two by the opacity each line is stroked with (slider, zoom, reload, PNG, selection, search, players, "Ver cambios") and eight on the control not touching the others at window widths from 320 to 1366 px.
- A subagent reviewed the whole branch, trying odd layouts, damaged settings and every way of changing scene, map and list.
- With it off, both maps were compared pixel by pixel with the build before: the same.
- Time to draw a frame with every line, off and on, 200 characters all related and 1000 x 20: at most 5 % more.
- The `.exe` rebuilt with it has not been run.

## Drawing interface (2026-12-26)

- `npm test`: 53 files, 819 tests; browser groups 57/57, nine new: frame, exit and Esc in both modes; the toolbox; and seven window sizes where nothing covers anything. All groups now run with visible scroll bars, as a user has them.
- A subagent reviewed the whole branch.
- The `.exe` rebuilt with it has not been run.

## Map-first interface (2026-12-26)

- `npm test`: 52 files, 819 tests; browser groups 71/71. New ones: the character sheet, the sheet over both maps, the list with its folding, adding in an empty list, the matrix and the three views, the relation map, the menu of the fog, and window sizes where a panel over the map covers no control. The checks of the old layout were adapted, not removed.
- `node e2e/run.js 2/4` runs one of four parts and `node e2e/run.js sheet` the groups with that text in the name; `E2E_WORKERS` sets how many run at the same time (half of the processors if not said).
- Screenshots looked at: 1366 and 1000 px in both themes, 360 px in dark.
- A subagent reviewed the whole branch; its findings are fixed but for one, noted in [progress.md](progress.md).

- The `.exe`: 19 checks on a copy with its own data folder, driven with real clicks; all passed. The user's data was not touched.

**Review of the tests** (a second subagent, at the user's request):

- The browser checks went from 3 min 53 s, one at a time, to about 25 s; five complete runs without a failure.
- Three checks could hardly fail and now do: the fog applied to later scenes, things marked hidden for the players, and "Guardar" before a restart. To prove the checks, 39 faults were put one at a time in a copy of the app: all were noticed (two, only after making the fault stronger).
- The timed unit tests count processor time, not the clock: one failed when the computer was busy. `smoke.test.js` (1 + 1 = 2) was removed.
- Until this review the browser checks left what they saved in the user's downloads folder (1,314 small files; deleted at the user's request).
- The browser benchmark had stopped working with the new views; repaired. It showed that with long lists the new interface was up to four times slower than `master` in edits, for some style rules. Corrected:

| js time, or time per frame | 1000 x 20: `master` / before / now | 5000 x 20: `master` / before / now |
| --- | --- | --- |
| Edit a cell | 21 / 80 / 25 ms | 93 / 394 / 103 ms |
| Hide a character | 29 / 44 / 16 ms | 174 / 249 / 108 ms |
| Scroll the matrix | 7 / 34 / 20 ms | 7 / 92 / 31 ms |

The matrix still scrolls slower than on `master`: it shows about three times as many cells. The Node benchmark is as on `master`, with no failed step.


## "Mis roles" and the entrance (2026-12-26)

- `npm test`: 53 files, 840 tests; browser groups 83/83. New ones: the cards and each of their actions, going back and forth, reloading, keys that must not reach the role below, a relation being typed, double clicks, and the entrance.
- Faults found and corrected on the way: a reload right after opening the first role went back to the cards; importing a file over 1 MB left the app not answering the mouse (found by the benchmark).
- Independent review: nothing critical. Its three important findings are corrected, each with a check that failed first: a relation typed in the matrix was lost on leaving, opening a role in a second tab stopped the autosave of the first, and a double click on a card also pressed what appeared under it. The minor ones are in [progress.md](progress.md).
- The `.exe`: a copy with its own data folder, started on a list made with the earlier version, driven with real clicks. The user's data was not touched.
- Times as before the change: editing a cell 25 ms with 1000 characters and 104 ms with 5000; hiding one, 16 and 114 ms. The other profiles of the benchmark ran without a failed step.

## Server of the accounts (2026-12-27)

- `npm run test:server`: 20 checks with two accounts and nobody, on the Supabase of this computer. Reading, writing, files and functions of the other account; each limit at its value and one over; ten saves at once; old revisions; contents that are not a role; images without permission, of a false size, replaced; the registration when it is full.
- `npm run test:accounts`: 11 checks. Creating an account with its email, recovering the password, used links, mistakes, Enter pressed several times, logging out in another tab, no server or one that does not answer, a guest that sends nothing, blocked storage, the Windows program.
- They uncovered that the server told which emails had an account; closed in its settings and in the page.
- Independent review, security first: nobody reached the data of another account. Corrected, each with a check that failed first: addresses to upload later skipped the 25 MB; asking twice for the password told who has an account; invented emails could close the registration; signing up made the log ins wait; the roles could fill the database.
- To prove the checks of the server, it was broken on purpose in five ways (a table without rules, uploads without permission, direct writes, saves without a lock, images replaced): all were noticed.

- The user's test project, from outside and with the public key: without an account every table and function is refused, and the published page reaches it. The checks that create accounts were only run on the local server.
- The `.exe`, a copy with its own data: accounts disabled, the rest as in phase 1.

## Roles in the cloud (2026-12-27)

- `tests/sync.test.js`: the sending and bringing against a false server that keeps the rules of the real one, with a false clock: the 10 and 30 s, the connection cut before and after each request (also turning the computer off there), an answer that is lost, two computers with each answer, deleted roles, each kind of refusal, the session ended.
- `tests/random.test.js`: 52 random campaigns go to the form of the cloud and back the same.
- `npm run test:accounts`: with two browsers as two computers and the local server: a role with a map and a photograph of over 2 MB, both changing the same role, no connection, limits, the roles of the guest, logging out with something not sent, deleting, and a tab left open while another account logs in.
- `npm run test:server`: images before their role, missing ones, leftovers, WebP. The growth of the database, measured: [server.md](server.md).
- Faults found and corrected on the way: with two tabs, a needless notice on changing account; "Guardar" did not ask about a conflict while a field had the focus; the library hid for 7 s that there was no connection.
- Speed as before: editing a cell 27 ms with 1000 characters, hiding one 16 ms.
- The `.exe`, a copy with its own data: as before, accounts disabled.
- Independent review, loss of work first: nine findings. Corrected, each with a check that failed first: logging out in one tab removed, without asking, what another had left unsent; the question about two computers could open under the loading screen and not be answered; a refusal after a cut stayed as "Sin conexión" and was not sent again; Safari's words for having no connection were not known (only checked with its text, not in Safari); a save of one's own taken for another computer's after a cut; a server without the account emptied the computer; some refusals promised another try and had none. Also corrected, without a check of its own: staying on the page when the browser asks before reloading.
- Left as it is: a guest with the autosave off who logs in gets the roles saved on the computer once, so as not to lose them when the page loads again.
- Not explained: in one run a check of the server failed after a wait of 29 s, in which its logs show no request arriving. Which one was not noted. The next ten runs were 22/22.

## The `.exe` with accounts (2026-12-27)

- `npm run test:program`: 8 checks with the real window, three at a time. An account created in the program, confirmed in a browser and used in both; closing right after typing, with connection, without it and with a server that does not answer; pressing the X twice; closing with the question of two computers on screen; turning Windows off (its message sent to the window); minimizing and restoring; the lists of the guest after copying them to an account and logging out.
- The last one also with data made by the program before the accounts: the same files exported before and after.
- The date of the user's data folder is compared before and after each run.
- Independent review: nothing critical nor important, and no way found of losing work. Its six minor findings are corrected: closing waited or asked without a reason in four cases (each reproduced or checked in `closing does not ask nor wait without a reason`; a crash of the page while closing was only corrected by reading), texts that spoke of the browser, and the check of the user's folder, which now looks at the dates of all its files.
- The variables of WebView2 (`WEBVIEW2_USER_DATA_FOLDER`) do not win over the folder written in the program: tests must not rely on them.
- All suites: 923 tests; 82/82 browser groups (one moved to the accounts); 22/22 of the accounts; 22/22 of the server. The `.exe` of `release/` itself has not been run.

## Opening to the public (2026-12-27, tasks 1 to 4)

- Deleting the account: the order of the calls, refused with something left, an old session and an old permission no longer serve, the other accounts untouched; in the browser, the wrong email, without connection, and with another tab and another computer open, which do not bring it back.
- The check against robots: a stand-in that gives a pass, fails, never answers (15 s) or needs the person; the real one of Cloudflare with its key for tests, in Chrome and inside the program; and a server with the check on, which refuses the three requests without a pass. The key that needs the person was only seen to ask, not solved.
- Each build has only its own project; the texts and the emails; the link of the terms from the program.
- A backup put back on this computer. Not tried with a hosted project.
- All suites: 938 tests; 82/82 browser groups; 25/25 of the accounts; 24/24 of the server; 9/9 of the program; the backup.
- Once, the check of the player view saw a hidden character. It was the check: a frame of the usual view, still to be painted, was counted. Looked at frame by frame, 12 times, the player view never paints it; the check now waits first.
- After changing the name to Constelarol, all suites again, and the `.exe` built, not run itself.
- Two runs of the accounts failed with "it does not enter". The helper of the checks was wrong twice: it took the page for entered before it had started (the cause of a third failure, under load), and gave that text to any error of the browser. Corrected; the first two were not made to happen again, so their cause is not proved.
- Passwords: 3,000 common ones refused before asking the server; from inside, a wrong present one is refused, the other computer goes out and this one goes on. On the server, set to ask for the present one, a session without it cannot change it. Signing up with the confirmation of the email off, once by hand.
- Once, with the program being built at the same time, the real check did not end in 8 s. It takes about 2; the check now waits what the app does.

## Not tested (as of 2026-12-27)

- A real screen reader, Windows high contrast, 200 % text-only zoom.
- Touch on a real device; a second screen.
- Browsers other than Chrome; a full disk; real databases of old versions.
- The mission screens with axe or in the light theme.
- A download that fails or is cancelled in the `.exe`; a real out-of-memory failure.

## Guía de pruebas de Constelarol

Marca cada línea al probarla y anota lo que viste cuando algo sea distinto.

**Estado (2026-12-27):** secciones 1 a 5 y 7 a 9 comprobadas. La sección 6 se omitió. La sección 10 (arreglos de la revisión), la 11 (atributos y colores), la 12 (sugerencias del buscador), la 13 (atenuar las líneas lejanas), la 14 (la nueva interfaz de dibujo), la 15 (la interfaz con el mapa primero) y la 16 («Mis roles») están pendientes. De la 17 (cuentas) está comprobado crear la cuenta, entrar y cerrar sesión; al recuperar la contraseña no llegó el correo (en estudio). La 18 (roles en la nube) está comprobada. La 19 (el programa con cuentas) está pendiente.

### Antes de empezar

Puedes probar en la página, <https://wilddobb11.github.io/mapa-final-web/>, que empieza con el ejemplo y guarda en ese navegador, o en el `.exe`, que abre tus roles. Lo que sigue es para el `.exe`.

El nuevo `.exe` usa los mismos datos que el anterior y los actualiza. Después, un `.exe` antiguo ya no puede abrirlos.

1. Antes de abrir el nuevo, abre el `.exe` que usas ahora, elige cada una de tus listas (ahora se llaman roles) y pulsa **Guardar**. Conserva esos archivos `.json` en un lugar seguro.
2. Abre el nuevo `.exe` y comprueba que en **Mis roles** hay una tarjeta por cada una.
3. Haz las pruebas con los archivos de ejemplo, no con tus roles.

Archivos de ejemplo: `prueba-mapa.json` (se abre con **Mis roles › Importar…**) y `prueba-personajes.csv` (se abre dentro de un rol, con **Archivo › Importar…**). Las secciones ya comprobadas nombran los botones de entonces: «Archivo › Cargar» y «Archivo › Nueva» están ahora en **Mis roles**.

### 1. Los cuatro fallos recién corregidos

- [x] **Localizar en una zona llena.** **Archivo › Cargar** `prueba-mapa.json`, abre la pestaña **Mapas**, clic derecho en «Guardia 2» en la lista, **Localizar en el mapa**. Esperado: una ventana muestra los cinco guardias.
- [x] **Guardar y cerrar.** Añade un personaje, pulsa **Guardar**, cierra la aplicación enseguida y ábrela de nuevo. Esperado: el personaje sigue ahí y no aparece «Sin guardar en archivo». (El autoguardado debe estar activado en **Opciones**.)
- [x] **CSV dos veces.** Pulsa **Archivo › Nueva** y luego **Archivo › Importar** con `prueba-personajes.csv`. Esperado: 5 personajes, llamados Íñigo Peña, -5, =Sombra, @Corvus y Marta. Pulsa **Archivo › Exportar** (CSV) e importa el archivo que acabas de exportar. Esperado: 0 añadidos.
- Un autoguardado dañado no se puede provocar a mano; se comprobó solo en el navegador.

### 2. El `.exe`

- [x] Se abre, muestra tus listas, y **Guardar** y **Cargar** funcionan.
- [x] El clic derecho en un personaje permite localizarlo.
- [x] Con cambios sin guardar, al cerrar la ventana pregunta antes.
- [x] Con cambios sin guardar, al apagar Windows avisa. Hazlo solo con tu trabajo guardado en otro sitio.

### 3. Mapas y escenas (lista de ejemplo «Prueba», pestaña **Mapas**)

- [x] Arrastra un personaje de un lugar a otro; **Deshacer** lo devuelve.
- [x] **◀ ▶** cambian de escena. En «La alarma» un guardia aparece muerto.
- [x] **Ver cambios** rodea a quienes cambiaron respecto a la escena anterior.
- [x] En la primera escena mueve un lugar y pulsa **Mapas › Aplicar mapa a las siguientes**. Esperado: pregunta antes de sobrescribir, y un solo **Deshacer** lo revierte todo.
- [x] Borra un lugar y acepta borrarlo también en las escenas siguientes.
- [x] **Exportar PNG** en las dos pestañas: la imagen muestra lo que se ve en pantalla.

### 4. Niebla y vista de jugadores

- [x] **Niebla**: cubre y destapa con cada herramienta.
- [x] **Vista de jugadores**. Esperado: no aparece «Espía secreta» ni «Pasadizo secreto», ni nada bajo la niebla. **Salir** vuelve.
- [x] En la segunda escena («La alarma») la niebla cubre la «Celda». Esperado: los jugadores no ven ni la celda ni sus guardias, y siguen viendo el «Patio», a Ana y a Bruno.

### 5. Dibujo (**Dibujar**)

- [x] Pincel, línea, rectángulo, círculo, polígono y goma; color, grosor y relleno.
- [x] Un trazo de pincel muy largo, sin soltar, se queda al soltar.
- [x] **Seleccionar** mueve y borra un trazo; **Texto**; **Cuadrícula**.
- [x] Un color de fondo, y **Sin fondo** para ver la capa de abajo. En una capa sin fondo, pulsar **Sin fondo** le pone el color de la casilla (así se consigue el blanco).
- [x] El dibujo se ve en la vista de jugadores, se oculta bajo la niebla y sale en el PNG.
- [x] Con mucho dibujado, mover el mapa y cambiar de escena sigue fluido.
- [x] Pon como fondo una imagen de un mapa real en **Mapas › Capas** (panel «Mapas y capas», «⋯» de la capa › **Poner fondo…**).

### 6. Otros dispositivos (si los tienes)

- [ ] Pantalla táctil: mapas, niebla y dibujo.
- [ ] Vista de jugadores en una segunda pantalla.
- [ ] Un lector de pantalla, el contraste alto de Windows y el texto ampliado al 200 %.

### 7. Misiones (pestaña **Mapas**)

- [x] **Misiones**: crear, editar y borrar; **Nueva misión** desde **Lugares**.
- [x] La ficha muestra quién está en el lugar y quién cumple cada requisito; **Completada**, **Fallida** y **Reabrir**.
- [x] «❗» en el mapa abre la ficha; no se ve en la vista de jugadores ni en el PNG.
- [x] Con el lugar borrado, o en una escena que no lo tiene, dice «lugar no presente».
- [x] Escribe una nota y cierra con **Cerrar** o Esc sin marcar resultado. Esperado: al volver a abrir, la nota sigue ahí.

### 8. La nueva interfaz (menús y rehacer)

- [x] Los menús **Archivo, Editar, Ver, Mapas y Ayuda** se abren con el ratón y con el teclado (flechas, Intro, Esc), y cada opción hace lo que dice.
- [x] **↶ ↷**, Ctrl+Z y Ctrl+Y deshacen y rehacen. **Ctrl+S** guarda, también mientras escribes en un campo.
- [x] **Archivo › Opciones**: cambiar entre tema claro y oscuro.
- [x] En **Mapas**: clic derecho en el fondo crea un mapa o una capa; al seleccionar un lugar o un trazo sus botones aparecen sobre el mapa.
- [x] Vista de jugadores: **Rehacer** devuelve lo deshecho, y Ctrl+S no hace nada.

### 9. Panel «Mapas y capas»

Guarda tus listas antes: lo que guardes con esta versión no lo abre una anterior.

- [x] **Capas** abre el panel; **Fijar** y **Soltar** (también en **Archivo › Opciones**) cambian entre columna fija y sobre el mapa, y se recuerda al reabrir.
- [x] Ocultar con el ojo y cambiar la **opacidad** de una capa se ve al momento y en la vista de jugadores.
- [x] **▲ ▼** y arrastrar cambian el orden de capas y mapas; **Deshacer** lo devuelve.
- [x] «⋯»: renombrar, poner y quitar fondo, aplicar a las siguientes y borrar.
- [x] **Nueva capa…** con clic derecho abre el panel con la capa nueva.

### 10. Arreglos de la revisión de código

Usa el `.exe` reconstruido el 2026-12-26.

- [ ] En una misión, pide «al menos» `1.000`: un personaje con 500 no lo cumple y uno con `1.500` sí.
- [ ] En el `.exe`, **Guardar** quita «Sin guardar en archivo» y al cerrar la ventana no pregunta.

### 11. Atributos y colores

Guarda tus listas antes: lo que guardes con esta versión no lo abre una anterior.

- [ ] **Archivo › Atributos…**: crea «bando» con «Aliado» y «Enemigo», y reparte personajes con **Personajes…**.
- [ ] Divide una categoría: renómbrala, crea otra y pasa a ella a varios. Un solo **Deshacer** los devuelve juntos.
- [ ] En **Aspecto**, cambia **Colorear por**: cambian los dos mapas, la lista y el PNG. Quien no tiene categoría se ve transparente y los muertos siguen en gris.
- [ ] En **Aspecto**, desmarca una categoría: sus personajes se ven transparentes en los dos mapas y en la lista, siguen en su sitio y la búsqueda los encuentra. Al marcarla vuelve el color.
- [ ] **Vista de jugadores**: los mismos colores, sin el cuadro.
- [ ] Borra el atributo elegido: vuelve el color propio. **Deshacer** lo recupera todo.
- [ ] Busca `aliado` y `bando aliado`. En una misión pide «bando, igual a, Aliado».
- [ ] Cierra esa misión y borra el atributo: la misión queda como estaba, con «ya no existe en la lista».
- [ ] Exporta el CSV, borra un personaje e impórtalo: vuelve con su categoría.

### 12. Sugerencias del buscador

- [ ] Pulsa el buscador vacío: salen los atributos, las propiedades y los tipos de relación de la lista.
- [ ] Elige una propiedad: salen sus valores, con cuántos personajes tiene cada uno. Elige uno: se busca.
- [ ] Escribe parte de un nombre, de un valor o de un tipo de relación: la lista se acorta.
- [ ] Con el teclado: ↓ y ↑ recorren la lista, Intro elige, Esc la cierra y otro Esc borra la búsqueda.
- [ ] Escribe un nombre y pulsa Intro sin marcar nada: va a la siguiente coincidencia, como antes.
- [ ] Da a un personaje la propiedad «facción» con un valor igual a un tipo de relación (en la lista de ejemplo, «aliados») y busca `facción aliados`: sale ese personaje.

### 13. Atenuar las líneas lejanas

- [ ] En «Relaciones», abre «Aspecto» y marca «Atenuar lejanas»: las líneas largas se ven más transparentes. Mueve el deslizador: cambia cuánto.
- [ ] Pon un 10 en una relación entre dos personajes alejados: su línea se ve completa. Con un 2, se atenúa.
- [ ] Pulsa un personaje: sus líneas se ven completas.
- [ ] En «Mapas», elige «Ver» › «Ver todas las relaciones» y marca «Atenuar lejanas», en «Aspecto»: se atenúan las líneas entre lugares alejados, también las de 10.
- [ ] Entra en «Vista de jugadores» y marca «Mostrar relaciones a los jugadores»: se ven igual de atenuadas. En «Exportar PNG…», también.
- [ ] Cierra la aplicación y ábrela: cada casilla sigue como la dejaste.

### 14. La nueva interfaz de dibujo

- [ ] En «Mapas», pulsa **Dibujar** (en la caja de la izquierda): el mapa tiene un marco azul y pone «Modo dibujo». Sal con **Salir (Esc)**, y otra vez con la tecla Esc.
- [ ] Pulsa **Niebla**: el marco es naranja. Elige **Polígono**, marca un punto y pulsa Esc tres veces: cancela, suelta la herramienta y sale.
- [ ] En **Dibujar**, pasa el ratón por los iconos: sale el nombre de cada uno. Prueba los nueve.
- [ ] Mueve el deslizador del grosor: sale una muestra en el centro del mapa. Dibuja: el trazo tiene ese grosor.
- [ ] Cambia el tamaño de la **Goma** y el del **Texto**, y vuelve al **Pincel**: cada uno recuerda el suyo.
- [ ] Dibuja un trazo largo que pase por debajo de la caja de herramientas: no se corta.
- [ ] Entra en **Vista de jugadores** desde los dos modos: no se ven ni el marco ni las herramientas.
- [ ] Tus dibujos de antes se ven igual que siempre.

### 15. La interfaz con el mapa primero

- [ ] Arriba, cambia entre **Relaciones**, **Mapas** y **Matriz**: cada una llena el centro.
- [ ] Pulsa **+** junto al buscador, escribe dos nombres seguidos con Intro y pulsa Esc: el campo se esconde.
- [ ] Pliega la lista con **‹**, cierra la aplicación y ábrela: sigue plegada. Vuelve a abrirla con **Personajes**.
- [ ] Pasa el ratón por un personaje y pulsa el ojo: el nombre se ve más apagado. Pulsa **Generar mapa**: ya no sale.
- [ ] Pulsa un personaje: su ficha se abre a la derecha. Cambia el nombre y, sin pulsar Intro, ciérrala con **×**: el cambio queda.
- [ ] Con la ficha abierta, pulsa otros personajes en el mapa: la ficha los sigue, y ninguno queda tapado.
- [ ] Pulsa **Fijar**: la ficha tiene su propia columna. En **Mapas**, pulsa **Capas**: ocupa el mismo sitio. **Soltar** la devuelve sobre el mapa.
- [ ] Cierra la ficha y haz clic derecho en un personaje del mapa: **Ver ficha** la abre.
- [ ] Abre **Aspecto**: tiene «Colorear por» y «Atenuar lejanas». Queda abierto o cerrado igual en los dos mapas.
- [ ] En **Niebla**, usa **Aplicar a las siguientes ▾** con la capa y con el mapa.
- [ ] En **Matriz**, pulsa una casilla: la relación se edita a la derecha, sin tapar la tabla.
- [ ] Haz la ventana estrecha: la lista, el mapa y la ficha quedan uno debajo de otro y todo se puede pulsar.

### 16. Entrada y «Mis roles»

- [ ] La primera vez sale la página de entrada. Pulsa **Entrar como invitado**.
- [ ] Cierra y abre: ya no pregunta. **Iniciar sesión**, arriba en **Mis roles**, vuelve a la entrada.
- [ ] Sale **Mis roles**, con una tarjeta por rol. Los que ya tenías no dicen cuándo cambiaron hasta que los edites.
- [ ] Pulsa una tarjeta: se abre el rol, con su nombre arriba. La primera vez sale también el tutorial.
- [ ] Cambia algo y pulsa **‹ Mis roles**: su tarjeta es la primera, con «Modificado hace un momento» y «Sin guardar en archivo».
- [ ] **Crear rol**: escribe un nombre; se abre vacío. Vuelve: tiene su tarjeta.
- [ ] En **⋯**: **Cambiar nombre…** y **Duplicar**. Edita la copia y comprueba que el original sigue igual.
- [ ] En **⋯**, **Exportar…**: se descarga el `.json`. Con **Importar…**, ábrelo: entra como un rol más.
- [ ] En **⋯**, **Eliminar…**: si cancelas, no pasa nada; si aceptas, desaparece.
- [ ] Entra en **Dibujar** o en **Niebla** y pulsa **‹ Mis roles**. Al volver al rol, ya no estás en ese modo y lo dibujado sigue ahí.
- [ ] Empieza a cambiar un nombre en la ficha y, sin pulsar Intro, pulsa **‹ Mis roles**: el cambio queda. Lo mismo con un valor escrito en **Matriz**.
- [ ] Haz doble clic en una tarjeta: se abre el rol y nada más.
- [ ] Cierra la aplicación y ábrela: están todos. En la página, recargar dentro de un rol te deja en ese rol.

### 17. Cuentas

Usa el correo con el que entras en Supabase: de momento no se envían a otros, y son 2 por hora.

- [ ] **Crear cuenta**, abrir el enlace del correo: dice «Correo confirmado». Entra con tu contraseña.
- [ ] Recarga la página: sigues dentro. **Mi cuenta** enseña tu correo y el plan.
- [ ] **Cerrar sesión**: vuelve la página de entrada.
- [ ] Una contraseña equivocada lo dice, sin decir si la cuenta existe.
- [ ] **He olvidado la contraseña**: llega el correo, el enlace pide la nueva y entras con ella.
- [ ] Sin internet, entrar dice que no hay conexión, y **Entrar como invitado** funciona.
- [ ] Los roles de la cuenta y los de invitado van por separado (sección 18).

### 18. Roles en la nube (con cuenta)

1. Si tienes roles como invitado, entra con tu cuenta: pregunta cuáles copiar. Cópialos; al salir de la cuenta, los de invitado siguen donde estaban.
2. Crea un rol, añade personajes y espera unos 10 segundos: junto al nombre pasa de «Guardando…» a «Guardado».
3. Pon un fondo de mapa. Entra con la misma cuenta desde otro ordenador, o desde una ventana de incógnito: el rol está allí, con su mapa.
4. Quita la conexión, cambia algo y recarga la pestaña solo cuando vuelva: el cambio sigue ahí y se envía.
5. Abre el mismo rol en los dos sitios, cambia algo distinto en cada uno y pulsa «Guardar» en los dos: el segundo pregunta con cuál te quedas.
6. «Mi cuenta» dice el espacio usado. «Cerrar sesión» y volver a entrar: tus roles están.

### 19. El programa de Windows con cuentas

Cierra antes el programa si lo tienes abierto.

1. Abre el nuevo `.exe`. Como invitado deben salir tus listas de siempre.
2. Pulsa «Iniciar sesión» y entra con tu cuenta: salen los mismos roles que en la página. Si te ofrece copiar tus listas, elige las que quieras.
3. Cambia algo en el programa y espera a «Guardado». Ábrelo en la página: el cambio está.
4. Cambia algo y cierra el programa enseguida con la X. Mira en la página: el cambio también está.
5. Quita la conexión, cambia algo y cierra: no pregunta. Vuelve a conectarte y abre el programa: el cambio se envía.
6. «Cerrar sesión» y entra como invitado: tus listas siguen ahí.

### 20. Preparar la apertura al público

En la página, después de pegar el tercer archivo de tablas en `mapa-pruebas`.

1. En la entrada debe poner «Versión de pruebas». Abre «condiciones» y «privacidad» y léelas: di qué quieres cambiar.
2. Con una cuenta de prueba, no la tuya: «Mi cuenta» → «Eliminar mi cuenta…». Escribe otro correo: no deja.
3. Escribe el correo correcto y elimina. Vuelves a la entrada, y con esa cuenta ya no se puede entrar.
4. Entra como invitado: tus listas siguen ahí.
5. Con una cuenta de prueba: «Mi cuenta» → «Cambiar contraseña…». Con la actual mal escrita, o con «12345678» como nueva, no deja. Con una buena, la cambia; al cerrar sesión se entra solo con la nueva.
