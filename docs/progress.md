# Progress log

What has been built, phase by phase, and how. Read this first to know the current state of the project. Plan: `docs/superpowers/plans/2026-12-15-friends-implementation.md`.

**Current state:** Phase 0 approved and committed. Phases 0-3 approved and committed. Phase 4 in progress.

## Entry template

Append one entry per phase, newest at the bottom. Keep it factual and short.

```markdown
## Phase N: <name> — <date> — <approved by user: yes/no>

**Built:** files created or changed (one line each, with purpose).
**How:** key implementation decisions and anything that differs from the plan.
**Public interfaces:** exact signatures other code relies on (only if new or changed).
**Checks:** commands run and their result; manual checks and who confirmed them.
**Criteria covered:** list of the 12 criteria now met (numbers).
**Pending / notes:** known gaps, follow-ups, deviations to review.
```

## Entries

## Phase 0: Scaffold — 2026-12-15 — approved by user: yes

**Built:** `package.json` (scripts dev/build/test, dev dependencies only), `vite.config.js` (vite-plugin-singlefile), `index.html` (Spanish title and h1 "Mapa de relaciones"), `src/main.js`, `src/styles.css`, `README.md`, `.gitignore` (node_modules, dist, .superpowers), `tests/smoke.test.js`.
**How:** Vite 8.4.4, vite-plugin-singlefile 2.3.4, Vitest 5.1.2 (all latest at install time, dev only; zero runtime dependencies). The build inlines script and CSS into one `dist/index.html` (1.07 kB).
**Public interfaces:** none yet.
**Checks:** `npm test` → 1 passed. `npm run build` → OK, `dist/index.html` has 0 matches for `<script src=` / `<link rel="stylesheet"`. Task review (subagent): spec compliant, approved, no Critical/Important issues. Manual double-click check on file:// confirmed by the user when approving the phase.
**Criteria covered:** none yet (scaffold only).
**Pending / notes:** committed after user approval (first commit of the repo).

## Phase 1: Data model and JSON files — 2026-12-15 — approved by user: yes

**Built:** `src/model/role.js` (role, character and relation operations), `src/model/fileFormat.js` (JSON <-> role), `tests/role.test.js` (14 tests), `tests/fileFormat.test.js` (35 tests).
**How:** roles are mutated in place (the store will snapshot with `structuredClone` in Phase 4). Relations are a dictionary `"idA|idB" -> {v, t}`; positions are keyed by character id. `parseRole` validates everything first and builds a new role with new ids, so a bad file never leaves partial data. Every validation error is Spanish (`RoleError`, `FileFormatError`). Duplicate names are rejected case-insensitively after trimming.
**Public interfaces:**
- `role.js`: `MAX_CHARACTERS=300`, `MIN_VALUE=-10`, `MAX_VALUE=10`, `RoleError`, `createRole(name)`, `addCharacter(role, {name, color?, properties?})`, `updateCharacter(role, id, patch)`, `removeCharacter(role, id)`, `setRelation(role, fromId, toId, {value, type}, mutual=false)`, `getRelation(role, fromId, toId)` -> `{v, t}`.
- `fileFormat.js`: `FileFormatError`, `serializeRole(role)` -> object (`formato`, `version`, `nombre`, `personajes`, `matriz`, `tipos`, `posiciones`), `parseRole(data)` -> Role.
**Checks:** `npm test` -> 3 files, 50 tests passed. TDD RED/GREEN seen by each implementer. Task reviews (subagent): both approved, no Critical or Important. Review Focus 2 (malformed files) and 4 (delete cleans relations) are covered by passing tests.
**Criteria covered:** logic of 9 and 10 (save/load format). The buttons come in Phase 6.
**Pending / notes (Minor, parked):** `updateCharacter` strips `id` from patches but no test asserts it; patch fields like `color` are not validated; relation `type` is not validated as a string; a save drops all positions if any character lacks one (they are recalculated on load); diagonal values in files are ignored; role `nombre` empty is accepted.

## Phase 2: CSV import — 2026-12-15 — approved by user: yes

**Built:** `src/model/csv.js` (CSV parsing and import), `tests/csv.test.js` (15 tests).
**How:** the import parses first, plans the additions after de-duplication, and only then adds, so a fatal error (no `nombre` header, empty file, more than 300 characters) leaves the role untouched. The separator (`;` or `,`) is detected from the header line ignoring quoted text; BOM, CRLF and lone CR are handled; quoted fields keep separators, doubled quotes and line breaks. `color` is used only when it is a valid hex, otherwise the default color is assigned. Other columns become properties and empty cells are skipped. Existing names, names repeated in the file and blank names are reported in `skipped` with Spanish reasons. `role.js` was not modified; characters are added through `addCharacter`.
**Public interfaces:** `CsvError`, `parseCsv(text): string[][]`, `importCharactersFromCsv(role, text): { added: number, skipped: {name, reason}[] }`.
**Checks:** `npm test` -> 4 files, 65 tests passed. TDD RED/GREEN seen. Task review (subagent): approved, no Critical or Important; adversarial inputs (unterminated quote, only separators, ragged rows, 5 MB cell, lone CR) did not crash. Review Focus 1 (Excel CSV) is covered by passing tests.
**Criteria covered:** none of the 12 directly (CSV is an extra of the design). The Importar CSV button comes in Phase 6.
**Pending / notes (Minor, parked):** 3-digit hex colors like `#abc` are stored as given (also in `fileFormat.js`); `<input type=color>` needs `#rrggbb`, so normalize colors at the model layer in Phase 4 before binding the color editor (shared `normalizeColor`, update tests). `parseCsv(undefined)` throws a raw TypeError (the UI always passes a string). An unterminated quote swallows the rest of the file into one cell without a warning. No test for overflow that dedup brings back under 300.

## Phase 3: Map layout — 2026-12-15 — approved by user: yes

**Built:** `src/layout/force.js` (link building and force layout), `tests/force.test.js` (11 tests).
**How:** Fruchterman–Reingold variant with the spec's constants (k=130, 600 iterations, repulsion k²/d, attraction w·d²/k·1.2, extra repulsion for negative weights |w|·k²/d·2.5, gravity 0.08, step cap from 1.5k to almost 0). Initial positions on a circle with jitter from a seeded PRNG (mulberry32), so the same seed gives the same map. Coincident nodes are separated deterministically; output coordinates are always finite. `role.js` was not modified.
**Public interfaces:** `buildLinks(role): { nodes: {id}[], links: {a, b, w}[] }` (visible characters only; `w = (vAB+vBA)/2` normalized by max |w|; zero-weight pairs omitted) and `computeLayout(nodes, links, { seed = 1, iterations = 600, k = 130 } = {}): Record<id, [x, y]>`.
**Checks:** `npm test` -> 5 files, 76 tests passed. 300 nodes / 1,000 links lay out in about 355 ms. Task review (subagent): approved, no Critical or Important. Measured margins over 7 seeds: triangle clustering ratio 0.214–0.215 (threshold 0.5); negative pair about 800–1,050 units farther than an unrelated pair, always the farthest pair of the graph. Review Focus 3 (0 or 1 visible, all-zero weights) is covered by passing tests.
**Criteria covered:** logic of 5 and 7 (proximity from weights, visible clustering). Drawing comes in Phase 5.
**Pending / notes (Minor):** with the literal spec constants the layout spreads over about 1,000–2,000 units, so the map camera (`fitView`, Phase 5) must fit that scale. The negative-link test compares against one unrelated pair only (stronger: compare with the max). The 0.001 step floor means the last steps are not exactly 0 (matches "almost 0").
