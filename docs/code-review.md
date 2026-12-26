# Code review - 2026-12-25

Review of the whole local repository at commit `d8d2e36` (`master`, same as GitHub). The review changed no code. Line numbers refer to that commit; fixes made afterwards are marked under each finding.

## Verdict

The code is in good shape. No high-severity fault was found: saving, loading, the file format and the autosave are careful, and all checks pass. There are two medium findings, four low ones and two maintenance notes. All were dealt with afterwards (M2 and L2 in part); the fixes are on `master`.

## Checks run

| Check | Result |
| --- | --- |
| `npm test` | 48 files, 704 tests passed |
| `npm run test:browser` | 26 of 26 groups passed |
| `npm audit` | no vulnerabilities |
| `npm outdated` | nothing outdated |

"Reproduced" below means the fault was run with a throwaway script on the project's own modules, in Node. "Read" means it follows from the code and was not run.

## Medium

### M1. Mission requirements misread numbers with a thousands separator (reproduced)

`src/model/missions.js:8` and `:10`. The dot and the comma are both taken as the decimal mark, and only one is allowed. In Spanish, `1.000` means one thousand, but it is read as 1.

| Character has | Mission asks "al menos" | Shown | Right answer |
| --- | --- | --- | --- |
| 500 | 1.000 | met | not met |
| 2 | 1.000 | met | not met |
| 1.500 | 100 | not met | met |
| 1.500,5 | 1 | not met | met |

Nothing warns: `1.000` is accepted as a valid number. Also, "igual a" compares text, so `1,5` and `1.5` are different.

Suggested fix: decide what a dot means. Treating a dot followed by exactly three digits as a thousands separator covers the usual cases.

**Fixed (2026-12-25):** dots between groups of three digits are thousands and the comma is decimal; any other single dot is still decimal. "igual a" also matches the same number written differently.

### M2. Copies of a damaged autosave pile up and cannot be reached (reproduced)

`src/main.js:50-53` and `:72`, `src/model/storage.js:463`.

- When a list cannot be read, the whole database is copied to the `backup` store, images included (up to 300 MB of backgrounds per list).
- The damaged records stay until the first autosave. With the autosave off, or with the app closed before its interval, the next start copies everything again. Three starts gave three copies.
- Nothing in the app reads, lists or deletes those copies. The message says a copy was saved in the browser, but the user has no way to get it back.
- Each copy uses browser space. If a copy no longer fits, the autosave is switched off.

It needs a damaged database first, so it should be rare. It matters because it happens exactly when the user's data is at risk.

Suggested fix: keep only the newest copy or skip a copy equal to the last one, and offer a way to download it.

**Fixed in part (2026-12-25):** data equal to the newest copy is not copied again; no copy is ever deleted. The app still offers no way to read or download the copies; the user decided not to add it (2026-12-25).

## Low

### L1. A startup error leaves an empty page and no trace (read)

`src/main.js:208`. `main().catch` removes the loading screen and discards the error: no message and nothing in the console. The `catch` around `startup()` in `main()` drops its error too. A failure in the field could not be diagnosed. Logging the error and showing one line would be enough.

**Fixed (2026-12-25):** the error is logged and the page says it could not start.

### L2. "Guardar" marks the list as saved when the download starts, not when it ends (read, not reproduced)

`src/ui/topbar.js:71-84`. If the download is cancelled or fails (a browser set to ask where to save, a full disk), "Sin guardar en archivo" is already gone and closing no longer warns. A page cannot know how a download ended; the `.exe` could, through WebView2's download events.

**Fixed in part (2026-12-25):** in the `.exe` a list is marked saved only when its download completes. A browser does not tell the page, so there nothing changed.

### L3. Very large drawings overflow the call stack (reproduced)

`drawingBounds` (`src/model/drawing.js:140`) spreads one value per mark into `Math.min` and `Math.max`; `exportArea` (`src/model/boardView.js:53`) does the same with its boxes. In Node, 100,000 marks in a layer work and 130,000 throw `RangeError`. Hand drawing will not get there; a generated or altered file could. `src/map/geometry.js` already uses a loop for this reason.

**Fixed (2026-12-25):** the boxes are measured with loops, also the fog stroke box in `src/ui/fogPaint.js`.

### L4. Every `RangeError` is reported as "out of memory" (read)

`isMemoryFailure`, `src/ui/loading.js:9`. A programming error such as the one in L3 would tell the user the memory ran out, which sends them looking in the wrong place.

**Fixed (2026-12-25):** only errors worded as a failed allocation, and a full storage, are reported as memory.

## Maintenance

These change nothing for the user. They touch approved code, so they need the user's agreement first.

- **S1.** `src/ui/places.js` has 1,144 lines and covers drawing on canvas, pointer and keyboard handling, the player view, export and the map actions. Canvas painting and export are the clearest parts to move out.
- **S2.** The `make` element helper is written again in 18 files under `src/ui/`, `openDialog` in three, and the arrow-key table in three drawing tools. One shared module would remove the copies.

**Done (2026-12-26):** canvas painting moved to `placesPaint.js` and the image export to `placesExport.js` (`places.js`: 930 lines). `make`, the dialog and the arrow table are in `ui/dom.js`. The drawn map, the exported PNG, the player view and the dialogs of a test map came out identical before and after.

## Review of the fixes (2026-12-25)

A second reviewer (a subagent) went through every change against `d8d2e36`, looking for behavior altered beyond the fixes. No high or medium problem.

- Fixed: a `NaN` in the stored data made every copy look new; "igual a" matched different numbers of more than about 15 digits; an empty fog stroke from a damaged autosave stopped the painting.
- Left, found before the fixes: `drawn.push(...entries)` in `src/model/boardView.js` still overflows with about 200,000 characters on one pin.
- Left, very unlikely: in the `.exe`, changing scene between "Guardar" and the end of the download leaves the list marked unsaved.
- By design, worth knowing: `007` equals `7`; `1.500` and `3.141` are read as thousands, also in missions already saved.

## Already known

The faults listed in [progress.md](progress.md) (two of looks, nine minor ones) and the accessibility gaps left to the user were not counted again.

## Looked at and found sound

- File loading checks types, indexes and coordinates, and builds new ids.
- The autosave writes in one transaction and does not overwrite what another tab saved.
- No `innerHTML`, `eval` or similar; the page's security policy allows no network.
- CSV export neutralizes values that a spreadsheet would run as formulas.
- The player view paints its first frame already filtered.
- The `.exe` serves only its own page, blocks other navigation and asks before closing with unsaved changes.

## Limits of this review

- One reviewer (Claude), reading and running code. No second reviewer.
- Model and interface modules were read; tests, the browser checks, the benchmarks, the styles, the layout engine and the example and tutorial texts were only skimmed.
- The `.exe` was not built or run. Touch, a second screen and a screen reader were not tried.
