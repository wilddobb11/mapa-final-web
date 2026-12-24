# Progress

Current state and what is pending. The log of everything built up to 2026-12-24, phase by phase, is in [history.md](history.md#progress-log).

## Current state (2026-12-24)

- Everything planned is complete, approved, checked by hand by the user and on `master` (pushed to GitHub): first version, optimization, search, locate and accessibility, timeline and statuses, physical maps, fog of war with the player view, drawing tools and missions.
- The `.exe` was last rebuilt on 2026-12-24 with Vite 8.4.6; that build has not been run.
- Where the work differs from its plans, it stays as approved (user, 2026-12-24).
- Left aside (user, 2026-12-24): checks of touch, a second screen and accessibility with real tools. Phone layout postponed.
- Documentation reorganized, approved and on `master`.
- In progress on branch `interface`: a simpler interface with a menu bar, and redo (design and plan in `superpowers/`, 4 phases). Phase 1 approved; phases 1 and 2 approved; phase 3 in progress.

## Pending: looks, for a future update (user, 2026-12-23)

1. With a place selected, the place bar takes a second row at 1366 px wide and the map moves down about 50 px.
2. At 1366 px wide and under about 450 px high the map has no height (older than the drawing tools).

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
