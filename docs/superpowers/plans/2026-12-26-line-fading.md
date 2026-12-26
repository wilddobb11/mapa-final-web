# Fading far relations: work plan (part 3 of 4)

Spec: [2026-12-26-line-fading-design.md](../specs/2026-12-26-line-fading-design.md). Approved by the user (2026-12-26), with the three changes below. New branch `fading`, from `master`.
Each phase is tests first, gets an entry in `docs/progress.md`, stops for the user's review and is committed when approved. Implemented inline, with one reviewer subagent at the end. No new dependencies, UI in Spanish, nothing pushed unless asked. The list file and the autosave do not change.

## What the evaluation changes in the design (approved)

1. **One control per map tab**, each with its own tick and slider, instead of one in "Relaciones" for both: fading can be on in the physical maps only.
2. **What "far" means.** The design compares with the usual spacing (relation map) or usual length (physical). Neither works: the nearest neighbour is at 20-139 units while the median line is 179-589, so almost every line would fade; and with two towns of 5 people, 25 of the 45 lines go between towns, so the usual length is the long one and nothing would fade. Instead, each map is measured between its own short lines (10th percentile) and long ones (90th).
3. **Strength is the stronger of the two directions**, not their average: 10 one way and -10 the other average 0 and would fade as the weakest.

Also found: a relation with only a type (value 0 both ways) has no line today, so there is nothing to fade; that stays.

## The rule (`src/model/fading.js`, new)

- `lineScale(edges) -> { near, far }`: 10th and 90th percentile of the lengths; `null` without edges.
- `farness(length, scale) -> 0..1`: `(length - near) / max(far - near, near)`, clamped; 0 when the divisor is 0. Similar lengths therefore barely fade, and a single line never does.
- `lineOpacity(edge, scale, { amount, byStrength }) -> 0.1..1`: `1 - amount * farness * (byStrength ? 1 - strength / 10 : 1)`, rounded to tenths so lines are still stroked in few groups. `strength = max(|ab.v|, |ba.v|)`.
- `amount` goes from 0.1 to 0.9 (slider 10-90 %, 70 % at first), so a line never disappears by fading alone.

## Phase 1: the rule and the "Relaciones" map

Files: create `src/model/fading.js`, `src/ui/fadeControl.js`, `tests/fading.test.js`; modify `src/model/settings.js`, `src/ui/map.js`, `src/styles.css`, `tests/settings.test.js`, `e2e/run.js`.

- [x] Write the three points above in the design, and this plan's approval.
- [x] Failing tests of the rule: 10 and -10 stay at 1 with `byStrength` and fade without it; 10/-10 in opposite directions stay at 1; at equal length, weaker is never more opaque; longer is never more opaque; two towns of 5: lines inside 1, between towns `1 - amount`; one line, equal lengths, and everyone on one spot: 1, never NaN; result never under 0.1.
- [x] Failing tests of the settings: `getFading(tab)` / `setFading(tab, { on, amount })`, `tab` being `'map'` or `'places'`; off and 0.7 at first; each tab apart; damaged values give the defaults.
- [x] Implement both.
- [x] `createFadeControl(tab, onChange)`: tick "Atenuar lejanas" and, only while ticked, a slider "Cuánto se atenúan" (with its label for screen readers). In the toolbar of "Relaciones", after "Reorganizar".
- [x] `drawMap` takes `fading`. In full: every line of the selected character, lines lit by a search, changed lines with "Ver cambios". Lines already dimmed by a selection or search stay as today.
- [x] The scale is worked out once per model, not per frame: zooming never changes it and dragging a character changes only their lines. The PNG uses the same setting.
- [x] Browser check, seen failing first: tick and slider change the canvas; a selected character's lines are in full; the choice survives a reload; the exported image fades too.
- [x] `npm test`, all browser groups, screenshots in both themes. With fading off the canvas must be identical to `master`'s. Entry in `progress.md`; stop.

## Phase 2: physical maps

Files: modify `src/ui/places.js`, `src/ui/placesExport.js`, `src/model/boardView.js`, `tests/boardView.test.js`, `e2e/run.js`.

- [x] The same control on the physical maps, with its own setting (floating at the bottom left: the bar had no room at 1366 px). Only distance counts (`byStrength: false`).
- [x] The scale uses all the lines between the characters drawn on that map, even those not shown, so "Mostrar siempre sus relaciones" does not change how the others look. Kept until the list, the map or the player view changes.
- [x] Failing tests of the scale: the same with one or all characters showing lines; hiding a layer updates it; no lines, no error.
- [x] The opacity multiplies that of the layers, as now. Same exceptions as in phase 1.
- [x] The player view and "Exportar PNG" follow the setting of the physical maps. The player bar gets no control.
- [x] Browser check: two groups far apart; near lines in full, far ones fainter, a 10 included; player view and image the same; at 1366 px with the panel fixed the bar does not grow taller than today by more than one line.
- [x] Time per frame with 200 characters all related and 1000 x 20, fading on and off, on both maps. If it adds more than a third, reduce the opacity steps.
- [x] Tests, entry, stop.

## Phase 3: closing

- [ ] Adjust the curve and the first value of the slider with the user, if they ask after trying it.
- [ ] Tutorial, README, `docs/project.md` (code map included), test guide section 13, `pending-checks.md`, `testing.md`, `conversations.md`.
- [ ] One reviewer subagent over the whole branch; fix what matters, tests first.
- [ ] `.exe` and desktop zip rebuilt; the page inside checked against `dist/index.html`.
- [ ] Entry, stop. After approval: commit, archive the design and this plan in `history.md`.

## Review focus

Several towns of different sizes; one character very far from everyone; everyone on one spot; a list of two; "Ver cambios" with a removed relation (its dotted line stays as it is).
