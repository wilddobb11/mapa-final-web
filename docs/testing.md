# Testing record

Summary of the tests carried out. The detail of each phase (commands, tables, checks) is in [progress.md](progress.md).

## How to test

| Command | What it does |
| --- | --- |
| `npm test` | Automated tests of the logic (Vitest). |
| `npm run build` | Builds `dist/index.html`. |
| `npm run test:browser` | Builds and checks the page in headless Chrome (`e2e/run.js`), temporary profile. |
| `npm run bench` | Times and memory of the model and layout on large generated roles (Node). |
| `npm run bench:browser` | The same on the built page in headless Chrome, temporary profile. |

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
- Measurements with large backgrounds: see the Phase 1 entry in `progress.md`.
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
- Headless Chrome, temporary profile: autosave upgrade from the `maps` build; measurements in `progress.md`.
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
- Independent review of the branch; its findings fixed (see `progress.md`); earlier browser checks rerun.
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
- After the fixes: `npm test` 644 tests, `npm run test:browser` 18 groups, all passed. The sample files of `test-guide.md` were tried in headless Chrome.
- The `.exe`: a copy built with a temporary data folder opened, autosaved and kept the change after a restart. Closing with unsaved changes and Windows shutdown were not tried.
- Not tested: browsers other than Chrome, touch, a screen reader, a full disk, real databases of old versions.
- 2026-12-23: the user checked by hand the `.exe`, the fixes, maps, fog, player view and drawing: all confirmed. Skipped by the user: touch, a second screen, accessibility.

## Missions (2026-12-23)

- `npm test`: 47 files, 678 tests (new: `missions`, `fileMissions`, `missionMarks`, `markCentre`, the example's mission).
- `npm run test:browser`: 19 groups; the new one covers creating, the card, closing, reopening, undo, the mark (click, drag, corner handle) and that the PNG and the player view do not show it.
- Random campaigns with mission edits: 50 times longer before the review fixes, 20 times after; no failure.
- Screenshots of form, card and map at 1366 x 768, dark theme.
- Independent review of the branch; its two important findings fixed (see `progress.md`).
- Not tested: the `.exe`, touch, a screen reader, the light theme.

## Mission note kept on closing (2026-12-24)

- `npm test`: 47 files, 680 tests; `npm run test:browser`: 19/19 (the missions group now covers "Cerrar" and Esc); random campaigns 20 times longer.
- The user tried missions by hand before this change and approved them, and tried the note afterwards (2026-12-24).

## Not tested (as of 2026-12-24)

- A real screen reader, Windows high contrast, 200 % text-only zoom.
- Touch on a real device; a second screen.
- Browsers other than Chrome; a full disk; real databases of old versions.
- The mission screens with axe or in the light theme.
