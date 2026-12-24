# Missions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax.

**Closed plan.** The step boxes below were not ticked while working; `docs/progress.md` is the record of what was done. All three phases were approved and merged into `master` (2026-12-24). Later changes: the "❗" stands off its corner at any zoom (not the fixed pin offset of Task 4), and the note is also kept when the card is closed.

**Goal:** Pending missions attached to places of the physical maps, showing who there meets their requirements and recording them as done or failed.

**Architecture:** `role.missions` lives at role level, replaced and never mutated, undone by one journal entry. Pure logic in `src/model/missions.js`; dialogs in `src/ui/missions.js`; the maps tab only draws the mark and opens them.

**Tech Stack:** Vite, plain JavaScript, Vitest, puppeteer-core (`e2e/run.js`).

**Spec:** `docs/superpowers/specs/2026-12-23-missions-design.md`

## Global Constraints

- Zero runtime dependencies; single `index.html`; Spanish UI, English code and docs; pointer and keyboard use.
- User text never through `innerHTML`.
- Do not change other approved behavior. The toolbars must not wrap or move the map at 1366 px wide.
- File format version 6, field `misiones`; versions 1-5 still load. No database upgrade.
- Missions never appear in the player view or in "Exportar PNG", and are independent of scenes.
- Work by phases (Tasks 1-2, 3-4, 5): stop after each, write the `docs/progress.md` entry, and commit only after the user approves. Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
- Never touch the user's real lists; browser checks use temporary profiles.

## Review Focus

1. A property that is not a clean number ("4,5", " 4 ", "alto") or a repeated property: numbers are read, text does not meet "al menos", any repetition that meets counts. Test in Task 1.
2. A place renamed, then missing in the scene on screen: the mission shows the latest name any scene has. Task 1.
3. A damaged or hostile file (wrong types, `__proto__` as place id, unknown state): refused with a file error, nothing loaded. Task 2.
4. Undo or a character deleted while there are missions: closed records keep their names; undo restores the mission exactly. Tasks 1 and 2.
5. The card open while its mission disappears (Ctrl+Z): it closes without an error. Task 3.

---

## Phase 1: model and file (no screen)

### Task 1: Mission model

**Files:**
- Create: `src/model/missions.js`, `tests/missions.test.js`
- Modify: `src/model/journal.js` (entry `{ k: 'missions', missions }`), `src/model/timeline.js` (`ensureTimeline` adds `role.missions ??= []`)

**Interfaces (produces):**
```
Mission: { id, name, description, mapId, placeId, mapName, placeName,
           requirements: [{ key, op: 'min'|'equals', value: string }],
           status: 'pending'|'done'|'failed', note, participants: string[] }
addMission(role, { name, description, mapId, placeId, requirements }) -> Mission
updateMission(role, id, sameFields)
deleteMission(role, id)
closeMission(role, id, result: 'done'|'failed', note)
reopenMission(role, id)
missionSite(role, mission) -> { present: boolean, mapName, placeName, layerId: string|null }
presentAt(role, mission) -> characterId[]   // order of role.characters
meets(character, requirement) -> boolean
propertyKeys(role) -> string[]              // unique ignoring case, first spelling
```
Errors are `RoleError` with: `El nombre de la misión no puede estar vacío.`, `Elige un lugar para la misión.`, `Cada requisito necesita una propiedad y un valor.`, `«al menos» necesita un número.`, `La misión no existe.`
`addMission` and `updateMission` require the place to exist in the scene on screen, except an update that keeps `mapId` and `placeId`. Names and requirement texts are trimmed. An update that changes nothing records nothing.

- [ ] **Step 1: Write the failing tests.** Fixture: map "Ciudad", rect place "Bodega" 0,0,200,200 with a pin inside; Ana (`Fuerza`="4"), Beto (`fuerza`="2"), Caro outside.
```js
expect(meets(ana, { key: 'FUERZA ', op: 'min', value: '3' })).toBe(true);
expect(meets(beto, { key: 'Fuerza', op: 'min', value: '3' })).toBe(false);
expect(meets(withProps(['Fuerza', ' 4,5 ']), min4)).toBe(true);
expect(meets(withProps(['Fuerza', 'alto']), min4)).toBe(false);
expect(meets(withProps(['Fuerza', '1'], ['Fuerza', '5']), min4)).toBe(true);
expect(meets(withProps(['Tribu', 'fianna ']), { key: 'tribu', op: 'equals', value: 'Fianna' })).toBe(true);
expect(presentAt(role, mission)).toEqual([ana.id, beto.id]);   // one on the nested pin, not Caro
```
and, each as its own `it`: group members and characters hidden on the map are present; a character on another layer is not; `closeMission` stores `status: 'done'`, the note and `['Ana','Beto']`, and the record survives `removeCharacter`; `reopenMission` gives `pending`, `participants: []` and the same note; after `removePlace`, `missionSite` is `{ present: false }` with the stored names and `presentAt` is `[]`; a place renamed in an earlier scene and deleted in this one reports the new name; every edit is reverted by one `revert` of its journal; the errors above.

- [ ] **Step 2:** `npx vitest run tests/missions.test.js` — FAIL (module missing).
- [ ] **Step 3: Implement.** "Inside" is `contains(place.shape, [x, y])` from `geometry.js` on the place's layer (not `placeAt`, which gives only the innermost). A group counts at its own point. Every change does `note({ k: 'missions', missions: role.missions })` and assigns a new array.
- [ ] **Step 4:** `npx vitest run tests/missions.test.js` — PASS.

### Task 2: File format 6 and autosave

**Files:**
- Create: `src/model/fileMissions.js`, `tests/fileMissions.test.js`
- Modify: `src/model/fileFormat.js` (`VERSION = 6`, accept 1-6); version assertions in `tests/{fileFormat,fileMaps,fileFog,fileDrawing}.test.js`; `tests/storageMaps.test.js` (one case)

**Interfaces:**
- Consumes: the `Mission` shape of Task 1.
- Produces: `serializeMissions(role) -> object[]`, `parseMissions(list, maps, fail) -> Mission[]` (`maps` is `role.maps` in file order).

File entry: `{ nombre, descripcion, mapa: index|null, lugar: placeId, nombreMapa, nombreLugar, requisitos: [{ clave, condicion: 'min'|'igual', valor }], estado: 'pendiente'|'cumplida'|'fallida', nota, participantes: [string] }`. `mapa: null` when the map was deleted. Mission ids are new on load.

- [ ] **Step 1: Write the failing tests:** round trip of a pending, a done and a failed mission, one with its map deleted (same fields except ids, `presentAt` equal); a version 5 file loads with `missions: []`; `version` is 6; each of these throws `FileFormatError`: `misiones` not a list, no name, `lugar: '__proto__'`, `mapa: 99`, `estado: 'otra'`, `condicion: 'otra'`, `participantes: [1]`. In `storageMaps`: a saved role with a mission loads with it.
- [ ] **Step 2:** `npx vitest run tests/fileMissions.test.js` — FAIL.
- [ ] **Step 3: Implement.** Reuse the id rule of `fileMaps.js` for `lugar` (export `isId`). The autosave needs no change (`splitRole` keeps other role fields in the role record).
- [ ] **Step 4:** `npm test` — all PASS.
- [ ] **Step 5: Phase 1 close:** progress entry, stop for approval, then commit `feat: mission model and file format 6`.

## Phase 2: screen

### Task 3: List, editor and card

**Files:**
- Create: `src/ui/missions.js`
- Modify: `src/ui/places.js` ("Misiones" button), `src/ui/placeList.js` ("Nueva misión"), `src/styles.css`, `e2e/run.js`

**Interfaces (produces):**
```
openMissionList(store, { opener, only? /* mission ids */ })
openMissionCard(store, missionId, { returnFocus })
openMissionEditor(store, { missionId?, mapId?, placeId?, returnFocus })
```

- The button floats over the map with "Vista de jugadores" (one wrapper), enabled when the list has maps or missions, hidden in "Niebla", "Dibujar" and the player view.
- List: pending first, each with map, place, state (`Pendiente`, `Completada`, `Fallida`), `lugar no presente` when missing; `Nueva misión`, `Editar`, `Borrar` (confirm, class `danger`), `Cerrar`. `aria-label`s name the mission.
- Editor: Nombre (maxLength 100), Descripción (2000), Mapa and Lugar selects (places of every layer of the scene on screen; with none: `No hay lugares en este mapa. Crea uno primero.`), requirement rows (property input with a `datalist` of `propertyKeys`, `al menos` / `igual a`, value, `Quitar`), `Añadir requisito`, `Cancelar`, `Aceptar`. Model errors are shown with `window.alert` and the dialog stays open. A missing place keeps the current one unless another is chosen.
- Card: name, description, requirements, one row per present character with `✔` / `✘` per requirement (each with a text alternative `cumple` / `no cumple`), `Nadie en el lugar.` when empty, Nota (2000), `Completada`, `Fallida`; when closed, the record and `Reabrir`. It redraws on store changes and closes when its mission is gone.
- One dialog at a time: each closes before opening the next, and focus returns to the opener.

- [ ] **Step 1: Write the failing browser group** "missions: create, read who is there, close, reopen, undo": with a role built in the script (Fixture of Task 1, uploaded as `.json`), open "Misiones", create "Rescate" with `Fuerza` al menos 3, assert the card lists Ana `cumple` and Beto `no cumple`, type a note, press "Completada", assert the list shows `Completada`, reopen, press "Deshacer" and assert it shows `Completada` again; create from "Lugares"; open the card and press Ctrl+Z past its creation, assert no dialog and no page errors.
- [ ] **Step 2:** `npm run test:browser` — the new group FAILS (no "Misiones" button).
- [ ] **Step 3: Implement**, following the dialog helpers of `characterDialogs.js`; every edit goes through `store.commit(fn, { ifChanged: true })`.
- [ ] **Step 4:** `npm run test:browser` — all groups pass.

### Task 4: The mark on the map

**Files:**
- Modify: `src/model/boardView.js`, `src/ui/places.js`, `e2e/run.js`
- Test: `tests/boardView.test.js`

**Interfaces (produces):** `missionMarks(role, mapId) -> [{ placeId, layerId, ids, x, y, opacity }]`, one per place with pending missions, at the top right corner of its bounds (a pin: `x + 20`, `y - 20`).

- [ ] **Step 1: Write the failing tests:** one mark with two `ids` for two pending missions on a place; none for closed missions, hidden layers or places missing in the scene; `opacity` 0.35 on a faded layer.
- [ ] **Step 2:** `npx vitest run tests/boardView.test.js` — FAIL.
- [ ] **Step 3: Implement** the function; in `places.js` draw "❗" in a circle after the characters, only when `mode === 'places'`, and hit-test it before characters only with the selection tool. A click opens the card (one mission) or the list with `only` (several); a drag from it pans the map.
- [ ] **Step 4: Browser check** added to the group: the mark opens the card; no "❗" drawn in the player view, "Niebla", "Dibujar" or the exported PNG; at 1366 x 768 the map's top is where it was.
- [ ] **Step 5:** `npm test && npm run test:browser` — PASS.
- [ ] **Step 6: Phase 2 close:** progress entry, `docs/pending-checks.md`, stop for approval, commit `feat: missions on the maps tab`.

## Phase 3: example, documents, review

### Task 5: Example, help and final review

**Files:**
- Modify: `src/ui/example.js`, `tests/example.test.js`, `src/ui/tutorial.js`, `README.md`, `tests/random.test.js`, `docs/{progress,testing,pending-checks,conversations,README}.md`, `CLAUDE.md`

- [ ] **Step 1: Failing test** in `example.test.js`: the example has one pending mission, on "Taberna", with one requirement that some of its four occupants meet and some do not. Use "La llave del sótano", `Clase` igual a `Pícaro`.
- [ ] **Step 2:** run it — FAIL; add the mission with `addMission`; run — PASS.
- [ ] **Step 3:** tutorial step "Mapas", one paragraph: `«Misiones» apunta algo pendiente en un lugar: muestra quién está allí y cumple lo que pide, y se cierra como «Completada» o «Fallida».` One README line under "Use".
- [ ] **Step 4:** add mission edits to the random campaigns of `tests/random.test.js` (undo, file and autosave give the list back).
- [ ] **Step 5:** `npm test`, `npm run build`, `npm run test:browser` — PASS.
- [ ] **Step 6: Second reviewer** (requested by the user): one fresh subagent on Opus, never Fable, reads the whole branch against the spec and this plan. Fix findings, each seen failing first; rerun Step 5.
- [ ] **Step 7:** documents up to date, progress entry, stop for approval, commit. Merge and push only when the user asks.
