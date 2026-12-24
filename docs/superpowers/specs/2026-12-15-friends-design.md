# Friends: relationship map — design

Date: 2026-12-15. Source spec: `Mapa de relaciones especificación del proyecto.md` (kept as the detailed reference for the data model, force algorithm and UI; this document records the decisions made on top of it).

This is the first design. Some of it changed later (for example the 300-character limit, the autosave, the file format and the tutorial, now 9 steps): "Added after delivery" and the newer designs win where they differ.

## Intent

A single person keeps track of characters from games, mostly tabletop RPGs, mostly invented. They want to see how their own characters relate to other characters, and how the other characters relate to each other. The app turns an adjacency matrix of characters into a node map.

Single user, fully local, no server, no accounts.

## Goals

- Everything in the 12 acceptance criteria of the source spec.
- Several independent **roles** (one per game or campaign). Each role has its own characters, matrix and map. Characters are never shared between roles; copying a character from one role to another is the only reuse.
- **CSV import** of a character list into the open role.
- Works on PC first. Phone support comes after the PC version works, but nothing built now may block it.
- Delivered as a single `index.html` that opens by double click (option B). Packaging as `.exe` was out of scope at first; added after delivery (see below).

## Non-goals and anti-goals

- No distinction between the player's characters and other characters: all nodes are equal and differ only by color.
- No relation-type colors on the map (types are free text).
- No server, accounts, sync or cloud.
- No PWA yet (the `.exe` was added after delivery).
- No extra features beyond the spec and this document. Anything else is asked first.
- Anti-goal: losing user data silently (see Saving).

## Constraints

- Maximum 300 characters per role.
- Matrix values are integers from −10 to 10. 0 means no relation, negative means rejection or enmity.
- Zero runtime dependencies. Dev dependencies only (Vite, a single-file build plugin, Vitest).
- The built `index.html` must work from `file://`. Chrome blocks ES modules loaded from separate files over `file://`, so the build must inline everything into one file.
- Follow `CLAUDE.md`: latest stable versions, no overengineering, simple structure, concise, simple README.

## Approaches considered

1. **Single hand-written HTML file** (like the prototype). Simplest, but past ~2000 lines it is hard to maintain and test, and splitting into modules breaks under `file://`.
2. **Vite + plain JavaScript, built to one HTML file.** Small modules, automated tests, still one double-click file at the end, and the same code later serves a PWA or a Tauri/Electron wrapper. Needs Node only to build.
3. **React + Vite + d3-force.** Scales further, but heavier than a "basic" app needs; the force algorithm is already specified.

**Chosen: 2**, by the user. Node v26.14.0 and npm 11.21.3 are installed.

## Decisions

Taken from the user's answers:

- All nodes equal; color only.
- Roles are fully independent.
- Maximum 300 characters.
- Option B delivery; `.exe` later and only if wanted.
- Vite + plain JS, single-file build.

Taken by the builder side, to be checked (marked **my call**):

- **my call:** values are integers −10..10.
- **my call:** relation types are free text with no color.
- **my call:** undo with button and Ctrl+Z (60 steps), and the 7-step tutorial that opens the first time, as in the prototype.
- **my call:** the force layout is written by hand following the source spec, without d3-force.

## Data model and file format

As in the source spec (JSON, version 1: `personajes`, `matriz`, `tipos`, `posiciones`). One file per role. Field names stay as in the spec so the prototype's files remain loadable. Loading validates the file and refuses it with a clear message if it is malformed or has more than 300 characters.

## CSV import

- One row per character, header row required.
- Column `nombre` is required; `color` is optional (hex, a random pleasant color otherwise).
- Every other column becomes a property (`clave` = column header, `valor` = cell). Empty cells are skipped.
- Names already in the role are skipped and reported, as are blank names. The import stops with a message if it would exceed 300 characters.
- The matrix for new characters starts empty (all 0).
- Accepts comma or semicolon separators and UTF-8 with or without BOM (Excel in Spanish locales exports with semicolons). Quoted fields with commas and line breaks are handled.
- CSV export (added 2026-12-21 at the user's request): "Exportar CSV" writes the active role's characters in the format above (`nombre`, `color`, one column per property key), semicolon-separated, UTF-8 with BOM so Excel reads the accents. Cells starting with `=`, `+`, `-`, `@`, tab or CR get a leading `'` so spreadsheets do not run them as formulas. The matrix is not exported.
- Content Security Policy (added 2026-12-21): `index.html` carries a `<meta>` policy that allows only its own inline script and style, `data:` and `blob:` images, and nothing else (no network).

## Map and matrix

- Force layout as specified: Fruchterman–Reingold variant, k = 130, 600 iterations with cooling, fixed random seed, "Reorganizar" changes the seed, only visible characters.
- At 300 nodes the layout is about 27 million pair operations; it runs with a "generating…" indicator so the window does not freeze.
- The matrix is virtualized: only visible cells are rendered, since 300×300 is 90,000 cells.
- At high node counts node names are shown only when zoomed in or when a node is selected, so they do not overlap.
- Matrix shows hidden characters dimmed; the filter only affects the map.

## Saving

- Save downloads the role as `.json`; Load opens a file as a new role; Export draws the map to a PNG at 2× and asks for a name.
- Autosave of all roles to `localStorage` as a backup between visits.
- The app shows when there are unsaved changes, because the browser can clear `localStorage`. The `.json` file is the safe copy.

## Layout

PC first (≥ 900 px): top bar with role selector and actions, left panel with Characters / Matrix tabs, map on the right. The responsive phone layout (tabs, pinch zoom, 44 px buttons) is a later step; code must not hardcode mouse-only assumptions (use pointer events).

## Left to the builder

Folder structure, module boundaries, matrix virtualization technique, exact tutorial wording, visual styling, test plan. Order of work follows the source spec's initial prompt, with CSV import added after save/load.

## UI language

Decided by the user: all text shown in the app (UI, tutorial, messages) is in Spanish. Code, identifiers, comments, commit messages and docs stay in English.

## Added after delivery

- **Dark mode**, requested by the user on 2026-12-16: follows the system setting until the top-bar button is pressed, then the choice is remembered. PNG export always uses the light palette.

- **Windows executable**, requested on 2026-12-16: a C# WinForms + WebView2 host in `desktop/` that embeds the built page. The web app keeps zero runtime dependencies; only the host uses the WebView2 package. Its data is separate from the browser version.

- **No character cap, large roles, timed autosave**, requested on 2026-12-17 and 2026-12-20: the 300-character limit was removed; undo stores per-edit entries instead of role copies; map generation, file loading, saving and CSV import show a loading screen (only map generation can be cancelled); layouts above 300 characters use a Barnes-Hut approximation (300 or fewer are identical to before); the autosave moved from `localStorage` to IndexedDB and runs on a timer (1 minute by default, adjustable or disabled in the Opciones dialog, only when something changed, not on close); map nodes have one fixed size. Details: `docs/superpowers/specs/2026-12-17-optimization-design.md`.
- **Search, locate and accessibility**, requested on 2026-12-21 and extended on 2026-12-22: a search box for names, properties and relations, "Localizar en el mapa", and a WCAG 2.2 AA audit (`docs/accessibility-audit.md`). Details: `docs/superpowers/specs/2026-12-21-search-locate-design.md`.
- **Timeline and character statuses**, approved on 2026-12-22: scenes per role with their own relations and statuses, "Ver cambios", file format version 2 (version 1 still loads). Details: `docs/superpowers/specs/2026-12-22-timeline-design.md`.
- **Physical maps** (delivery 2, built 2026-12-22 and 2026-12-23): maps with layers, places, characters, relations and groups per scene; file format version 3. Details: `docs/superpowers/specs/2026-12-22-maps-design.md`.
- **Fog of war and player view** (first part of delivery 3, approved on 2026-12-23): fog per layer and scene, "Oculto para jugadores", "Vista de jugadores"; file format version 4. Details: `docs/superpowers/specs/2026-12-23-fog-design.md`.
- **Drawing tools** (second part of delivery 3, approved on 2026-12-23): freehand drawing per layer and scene; file format version 5. Details: `docs/superpowers/specs/2026-12-23-drawing-design.md`.
- **Missions**, approved on 2026-12-24: something pending at a place of a physical map, with requirements and a result; file format version 6. Details: `docs/superpowers/specs/2026-12-23-missions-design.md`.

## Status

Approved by the user on 2026-12-15, including the "my call" decisions.
