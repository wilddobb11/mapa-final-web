# Progress log

What has been built, phase by phase, and how. Read this first to know the current state of the project. Plan: `docs/superpowers/plans/2026-12-15-friends-implementation.md`.

**Current state:** Phase 0 approved and committed. Phase 1 approved and committed. Phase 2 in progress.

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
