# Physical Maps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Physical maps with layers, places, characters, relations and groups, per scene of the existing timeline, with "Aplicar a las escenas siguientes".

**Architecture:** Each scene gains `maps`, `spots` and `groups`. These are **never mutated, only replaced**, so scenes share them safely, undo is one journal entry holding the previous value, and storage writes only map contents it has not written yet. Images are immutable and kept once per role.

**Tech Stack:** Vite, plain JavaScript, Canvas 2D, IndexedDB, Vitest, fake-indexeddb. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-22-maps-design.md` (read it with this plan; it holds all behavior).

## Phase status

The task boxes below were not ticked while working; this table is the state.

| Phase | Status (2026-12-23) |
| --- | --- |
| 1-5 | ✔ approved |
| 6-7 | ◐ built, waiting for the user's review |

## Global Constraints

- Zero runtime dependencies; single `index.html` that works from `file://`; CSP in `index.html` unchanged (`img-src data: blob:` already allows the images).
- UI text in Spanish; code and docs in English.
- Backgrounds: PNG input only, up to 20 MB, reduced to 4096 px per side, stored as PNG or WebP (0.9), whichever is smaller; all backgrounds in use by a list at most 300 MB.
- Never lose user data: file versions 1 and 2 and database version 2 keep loading.
- Do not change approved behavior beyond the spec's "What changes in existing behavior".
- Pointer events only; everything done by dragging or drawing also works by keyboard; light and dark themes.
- Switching scenes under 100 ms for about 100 characters and 150 scenes, maps included.
- **Stop after each phase** for the user's review and write the `docs/progress.md` entry first. Commit after the user approves the phase. Push only when asked.
- Browser checks use a temporary profile only. Until the last phase is approved, the user tries the branch in a private window. Work on branch `maps`.

## Review Focus

1. Data from delivery 1 (database version 2, files version 1 and 2): loads with no maps, nothing lost (Tasks 4, 5).
2. A broken or hostile file with maps (unknown image, non-PNG data URL, non-finite coordinate, bad shape): Spanish error, nothing added (Task 4).
3. A background that is not a PNG, is over 20 MB or cannot be decoded: message, nothing changes (Task 8).
4. Degenerate or concave shapes: not created when degenerate; grid cells always inside the zone (Task 1).
5. Scene or list changed while an image is being read or a shape is half drawn: it is dropped, never applied to another scene (Tasks 8, 9).

## Shared shapes (all tasks)

```js
role.maps     = [{ id, name }]                       // replaced, never mutated
role.images   = { [imageId]: { dataUrl, width, height } }   // only grows in memory
role.mapViews = { [mapId]: { activeLayerId, layers: { [layerId]: 'faded' | 'hidden' },
                  hidden: [characterId], showAll: false, always: [characterId] } }  // not undoable

scene.maps   = { [mapId]: content }                  // replaced as a whole
content      = { id, layers: [{ id, name, imageId, places: [place] }], deleted: [id] }  // new content.id on every change
place        = { id, name, color, shape }
shape        = { type: 'polygon', points: [[x, y], …] } | { type: 'rect', x, y, w, h }
             | { type: 'circle', x, y, r } | { type: 'pin', x, y }
scene.spots  = { [characterId]: { mapId, layerId, x, y } }
scene.groups = [{ id, name, mapId, layerId, x, y, members: [characterId] }]
```

A character has a spot, or is a member of one group, or neither.

---

## Phase 1: model, file and storage (no screen)

### Task 1: Geometry

**Files:** Create `src/map/geometry.js`; test `tests/geometry.test.js`.

**Produces:** `PIN_RADIUS = 30`, `CELL = 50`, `isValidShape(shape): boolean`, `contains(shape, [x, y]): boolean`, `area(shape): number` (pin: 0), `bounds(shape): {x, y, w, h}`, `placeAt(places, [x, y]): place | null` (smallest area that contains the point; a pin contains within `PIN_RADIUS`), `zoneCells(shape): [[x, y]]` (row by row, centres of `CELL` squares of the bounds that are inside the shape; `[]` for a pin).

- [ ] **Step 1: Failing test**

```js
const rect = { type: 'rect', x: 0, y: 0, w: 200, h: 100 };
const L = { type: 'polygon', points: [[0,0],[200,0],[200,50],[50,50],[50,200],[0,200]] };
expect(contains(L, [25, 150])).toBe(true);
expect(contains(L, [150, 150])).toBe(false);
expect(isValidShape({ type: 'polygon', points: [[0,0],[1,1]] })).toBe(false);
expect(isValidShape({ type: 'rect', x: 0, y: 0, w: 0, h: 10 })).toBe(false);
expect(isValidShape({ type: 'circle', x: NaN, y: 0, r: 5 })).toBe(false);
expect(zoneCells(rect)).toHaveLength(8);
expect(zoneCells(rect)[0]).toEqual([25, 25]);
expect(zoneCells(L).every((p) => contains(L, p))).toBe(true);
const inner = { id: 'i', shape: { type: 'rect', x: 10, y: 10, w: 20, h: 20 } };
expect(placeAt([{ id: 'o', shape: rect }, inner], [15, 15]).id).toBe('i');
expect(placeAt([inner], [500, 500])).toBeNull();
```

- [ ] **Step 2:** `npx vitest run tests/geometry.test.js` fails (module not found).
- [ ] **Step 3:** Implement (ray casting for polygons, shoelace area).
- [ ] **Step 4:** Test passes.

### Task 2: Maps, layers and places

**Files:** Create `src/model/maps.js`; modify `src/model/timeline.js` (defaults in `ensureTimeline`, copies in `insertCopy`), `src/model/role.js` (`createRole` starts with empty maps, images, mapViews), `src/model/journal.js`, `src/model/store.js` (`setMapView`); tests `tests/maps.test.js`, `tests/store.test.js`.

**Consumes:** `isValidShape` (Task 1).

**Produces** (all throw `RoleError` with Spanish text):
`addMap(role, name): map` (every scene gets the same content with one layer "Capa 1"), `renameMap(role, mapId, name)`, `deleteMap(role, mapId)` (every scene),
`contentOf(role, mapId): content` (scene on screen), `addLayer(role, mapId, name): layer`, `renameLayer(role, mapId, layerId, name)`, `moveLayer(role, mapId, layerId, toIndex)`, `deleteLayer(role, mapId, layerId)` (not the last one),
`addImage(role, {dataUrl, width, height}): imageId`, `setBackground(role, mapId, layerId, imageId | null)`,
`addPlace(role, mapId, layerId, {name, color, shape}): place`, `updatePlace(role, mapId, layerId, placeId, patch)`, `removePlace(role, mapId, layerId, placeId)`,
`setContent(role, sceneId, mapId, content)` (used by Task 14),
`setMapView(role, mapId, patch)`, and `store.setMapView(mapId, patch)` (bumps revision, marks unsaved, no undo step).
Journal entries: `{k:'board', scene, maps, spots, groups}` (previous references of one scene) and `{k:'mapList', maps}`.
Removed layers and places add their id to `content.deleted`.

- [ ] **Step 1: Failing tests**

```js
const role = createRole('R');
const map = addMap(role, 'Ciudad');
const layer = contentOf(role, map.id).layers[0];
newScene(role);
const shared = contentOf(role, map.id);
const pub = addPlace(role, map.id, layer.id, { name: 'Taberna', color: '#aa0000', shape: { type: 'rect', x: 0, y: 0, w: 100, h: 100 } });
expect(role.scenes[0].maps[map.id]).toBe(shared);                 // the other scene is untouched
expect(contentOf(role, map.id).id).not.toBe(shared.id);
removePlace(role, map.id, layer.id, pub.id);
expect(contentOf(role, map.id).deleted).toContain(pub.id);
expect(() => deleteLayer(role, map.id, layer.id)).toThrow('No se puede borrar la única capa del mapa.');
expect(() => addMap(role, '  ')).toThrow(RoleError);
expect(() => addPlace(role, map.id, layer.id, { name: 'x', color: '#000000', shape: { type: 'circle', x: 0, y: 0, r: 0 } })).toThrow(RoleError);
```

```js
// store: undo restores maps of every scene; view settings are not undone
store.commit((r) => addMap(r, 'A'));
const mapId = store.activeRole().maps[0].id;
store.setMapView(mapId, { showAll: true });
expect(store.isDirty()).toBe(true);
store.undo();
expect(store.activeRole().maps).toEqual([]);
expect(store.activeRole().scenes.every((s) => Object.keys(s.maps).length === 0)).toBe(true);
expect(store.canUndo()).toBe(false);
```

- [ ] **Step 2:** `npx vitest run tests/maps.test.js tests/store.test.js` fails.
- [ ] **Step 3:** Implement. One helper replaces the content of one map of one scene, noting the `board` entry; every operation goes through it.
- [ ] **Step 4:** `npm test` passes.

### Task 3: Characters on maps and groups

**Files:** Create `src/model/placement.js`; modify `src/model/role.js` (`removeCharacter`), `src/model/maps.js` (deleting a layer or map unplaces), `src/model/journal.js`; test `tests/placement.test.js`.

**Consumes:** `placeAt`, `zoneCells`, `CELL`.

**Produces:** `placeCharacter(role, id, {mapId, layerId, x, y})` (inside a zone, snaps to the free cell nearest to the first in row order; with no free cell, keeps x, y; leaves any group), `unplaceCharacter(role, id)`, `locationOf(role, id): {mapId, layerId, place} | null`, `zoneOccupants(role, mapId, layerId): Map<placeId, id[]>`, `createGroup(role, name, characterId): group` (at the character's spot), `addToGroup(role, groupId, characterId)`, `removeFromGroup(role, groupId, characterId)` (spot at `x + CELL, y`; an empty group disappears), `moveGroup(role, groupId, {layerId, x, y})`, `renameGroup(role, groupId, name)`, `placedOn(role, sceneId, mapId, layerId?): number` (characters, group members included).

- [ ] **Step 1: Failing tests** (helper `setup()` returns role, map, layer, two characters and a 100x100 rect place)

```js
placeCharacter(role, ana, { mapId, layerId, x: 80, y: 80 });
placeCharacter(role, beto, { mapId, layerId, x: 80, y: 80 });
expect(role.spots[ana]).toMatchObject({ x: 25, y: 25 });
expect(role.spots[beto]).toMatchObject({ x: 75, y: 25 });
expect(locationOf(role, ana).place.name).toBe('Taberna');
const g = createGroup(role, 'Guardias', ana);
addToGroup(role, g.id, beto);
expect(role.spots).toEqual({});
expect(role.groups[0].members).toEqual([ana, beto]);
removeCharacter(role, ana);
expect(role.groups[0].members).toEqual([beto]);
removeFromGroup(role, g.id, beto);
expect(role.groups).toEqual([]);
addLayer(role, mapId, 'Sótano');
deleteLayer(role, mapId, layerId);
expect(role.spots).toEqual({});
```

Also: a journalled `removeCharacter` reverted with `revert` restores spots and groups of every scene.
`role.spots` and `role.groups` are aliases of the scene on screen, set by `showScene`, like `role.statuses`.

- [ ] **Step 2:** `npx vitest run tests/placement.test.js` fails.
- [ ] **Step 3:** Implement; spots and groups objects are replaced, never mutated.
- [ ] **Step 4:** `npm test` passes.

### Task 4: File format version 3

**Files:** Modify `src/model/fileFormat.js`, `tests/fileFormat.test.js`; test `tests/fileMaps.test.js`.

**Produces:** `serializeRole` writes `version: 3` with: `imagenes: [{datos, ancho, alto}]` (only referenced), `mapas: [{nombre, vista: {capaActiva, capas, ocultos, verTodas, siempre}}]`, `contenidos: [{capas: [{id, nombre, imagen, lugares: [{id, nombre, color, forma}]}], borrados}]` (each shared content once), and per scene `mapas: {mapIndex: contentIndex}`, `ubicaciones: {charIndex: [mapIndex, layerId, x, y]}`, `grupos: [{nombre, mapa, capa, x, y, miembros}]`. `imagen` is an index or null; `forma` is the shape as is. Layer and place ids are kept, so elements still match after loading. `parseRole` accepts 1, 2 and 3.

- [ ] **Step 1: Failing tests**

```js
const data = serializeRole(roleWithMaps());          // 3 scenes, 2 sharing a content, one image in use and one not
expect(data.version).toBe(3);
expect(data.contenidos).toHaveLength(2);
expect(data.imagenes).toHaveLength(1);
expect(serializeRole(parseRole(data))).toEqual(data);
expect(parseRole(VERSION_2_SAMPLE).maps).toEqual([]);
for (const breakIt of [
  (d) => (d.imagenes[0].datos = 'data:text/html;base64,AAAA'),
  (d) => (d.contenidos[0].capas[0].imagen = 9),
  (d) => (d.contenidos[0].capas[0].lugares[0].forma = { type: 'polygon', points: [] }),
  (d) => (d.escenas[0].ubicaciones = { 0: [0, 'x', null, 1] }),
  (d) => (d.escenas[0].grupos = [{ nombre: 'g', mapa: 0, capa: 'x', x: 0, y: 0, miembros: [99] }]),
]) {
  const bad = structuredClone(data);
  breakIt(bad);
  expect(() => parseRole(bad)).toThrow(FileFormatError);
}
```

- [ ] **Step 2:** `npx vitest run tests/fileMaps.test.js` fails.
- [ ] **Step 3:** Implement. Update the existing version 2 assertions to 3.
- [ ] **Step 4:** `npm test` passes.

### Task 5: Storage, database version 3

**Files:** Modify `src/model/storage.js`; test `tests/storageMaps.test.js`.

**Produces:** new stores `contents` (key `[roleId, id]`) and `images` (key `[roleId, id]`). Scene records hold `maps: {mapId: contentId}`; the role record holds no `images`. Contents and images are written only when their id is not stored yet, and deleted when no scene refers to them. `backupUnreadable` and `clear` cover the new stores. The upgrade from 2 only creates stores; no record is rewritten. `save` and `load` signatures unchanged.

- [ ] **Step 1: Failing tests** (spy on `IDBObjectStore.prototype.put` to count writes per store)

```js
await storage.save(state([role]));                    // 1 image, 2 contents
expect(puts('images')).toBe(1);
resetPuts();
store.renameScene(...);                                // unrelated change
await storage.save(state([role]));
expect(puts('images')).toBe(0);
expect(puts('contents')).toBe(0);
const loaded = await (await open(name)).load();
expect(serializeRole(loaded.roles[0])).toEqual(serializeRole(role));
```

Also: a database written with the version 2 layout (create it in the test with `indexedDB.open(name, 2)`) loads with `status: 'ok'` and `maps: []`; removing a background then undoing and saving restores the stored image.

- [ ] **Step 2:** `npx vitest run tests/storageMaps.test.js` fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` and `npm run build` pass.

### Task 6: Measure

**Files:** Modify `bench/generate.js` (`createMapCampaign(characters, scenes, {maps, layers, places, imageBytes})`), `bench/bench.js`; `docs/progress.md`.

- [ ] **Step 1:** Profiles: 100 characters, 150 scenes, 3 maps of 3 layers with 30 places, every character placed, with images of 0, 2 MB and 10 MB per layer. Measure memory, file size, save, load, `showScene`, and the autosave write of one edit (fake-indexeddb in Node, then the built page in headless Chrome with a temporary profile).
- [ ] **Step 2:** Report the table to the user in `docs/progress.md`. If the autosave write or the file size is bad, stop and discuss before Phase 2. **Phase gate.**

---

## Phase 2: the "Mapas" tab, maps, layers, backgrounds

### Task 7: Tabs and map canvas

**Files:** Create `src/model/boardView.js`, `src/ui/places.js`; modify `index.html`, `src/main.js`, `src/styles.css`, `src/ui/topbar.js` (no change to its API); test `tests/boardView.test.js`.

**Produces:** `buildBoard(role, mapId): { layers: [{id, name, imageId, opacity, places}], nodes, counters, groups, edges }` (hidden layers omitted; faded `opacity: 0.35`; nodes, counters, groups and edges are `[]` until Tasks 10, 12 and 13); `mountPlaces(el, store, {search, changes, loading}) -> {redraw}`.

- [ ] **Step 1:** Test: hidden layer is absent, faded one has 0.35, unknown `mapId` gives empty lists.
- [ ] **Step 2:** It fails. **Step 3:** Implement `buildBoard`, then the UI: tab list "Relaciones" / "Mapas" above the right area with the same keyboard pattern as the panel tabs in `main.js`; map selector with "Nuevo mapa", "Renombrar", "Borrar" (confirm: `¿Borrar el mapa "X" de todas las escenas? Sus personajes quedarán sin colocar.`); canvas with pan, wheel zoom, +, −, "Ajustar" using `src/map/viewport.js`; empty message "Crea un mapa para empezar.". The relation map is redrawn correctly after switching back.
- [ ] **Step 4:** Test passes; headless check: create, rename, delete, undo, switch tabs and scenes, 320 px, no page errors.

### Task 8: Layers and backgrounds

**Files:** Create `src/ui/layers.js` (dialog "Capas"), `src/ui/imageImport.js`; modify `src/ui/places.js`; test `tests/imageImport.test.js`.

**Produces:** `checkImageFile({type, size}): string | null` (Spanish error), `fitSize(width, height, max = 4096): [w, h]`, `smallerImage(png, webp): dataUrl`, `readBackground(file): Promise<{dataUrl, width, height}>`, `activeLayerOf(role, mapId): layer`; `setBackground` refuses past the 300 MB total.

- [ ] **Step 1: Failing test**

```js
expect(checkImageFile({ type: 'image/jpeg', size: 10 })).toBe('El fondo debe ser una imagen PNG.');
expect(checkImageFile({ type: 'image/png', size: 20 * 1024 * 1024 + 1 })).toBe('La imagen supera los 20 MB.');
expect(checkImageFile({ type: 'image/png', size: 10 })).toBeNull();
expect(fitSize(8192, 4096)).toEqual([4096, 2048]);
expect(fitSize(100, 50)).toEqual([100, 50]);
```

- [ ] **Step 2:** It fails. **Step 3:** Implement. Reading runs under `withLoading`; a decode failure shows "No se ha podido leer la imagen."; if the list or scene changed meanwhile, nothing is committed. Dialog: per layer show / faded / hidden, active layer, "Añadir", "Renombrar", "Subir", "Bajar", "Borrar" (confirm with `placedOn` count), "Fondo…", "Quitar fondo". The canvas caches one `Image` per imageId.
- [ ] **Step 4:** Test passes; headless check with a real PNG, a JPEG and a truncated PNG. **Phase gate.**

---

## Phase 3: places

### Task 9: Place tools and list

**Files:** Create `src/ui/placeTools.js`, `src/ui/placeList.js` (dialog "Lugares"); modify `src/ui/places.js`.

**Consumes:** `addPlace`, `updatePlace`, `removePlace`, `isValidShape`, `placeAt`.

- [ ] **Step 1:** Test in `tests/geometry.test.js` for `moveShape(shape, dx, dy)` and `resizeShape(shape, handleIndex, [x, y])` (rect corners, circle radius, polygon vertex), added to `geometry.js`; a resize that gives an invalid shape returns the original.
- [ ] **Step 2:** It fails. **Step 3:** Implement: tools "Polígono" (click points, click the first point or Enter to close, Esc cancels), "Rectángulo", "Círculo" (drag), "Chincheta" (click); name and color asked on finish; select to move, reshape by handles, rename, recolor, delete. Keyboard: with a tool active the canvas is focusable, arrows move a cursor (Shift: larger step), Enter places a point; with a place selected, arrows move it. The "Lugares" dialog lists places with their parent place and offers rename, recolor, delete. A half-drawn shape is dropped when the map, layer, scene or list changes.
- [ ] **Step 4:** Headless check: each tool by mouse and by keyboard, undo, other scenes unchanged. **Phase gate.**

---

## Phase 4: characters, search, locate

### Task 10: Characters on maps

**Files:** Modify `src/model/boardView.js`, `src/ui/places.js`, `src/ui/characters.js`, `src/ui/map.js` (export `drawLabel`, no behavior change), `src/main.js`; test `tests/boardView.test.js`.

**Produces:** `buildBoard` nodes `{id, name, color, x, y, r, layerId, opacity, statuses?, dead?}` and counters `{placeId, name, x, y, ids}` (only when occupants exceed `zoneCells`; those characters have no node).

- [ ] **Step 1: Failing test:** a 100x100 zone holds 4; with 5 occupants `nodes` is empty and `counters[0].ids` has 5; hidden characters (`mapViews[mapId].hidden`) and hidden layers are left out; `visible: false` characters are still shown.
- [ ] **Step 2:** It fails. **Step 3:** Implement, then the UI: drag a row from the character list onto the canvas; context menu "Poner en…" (map, layer, place) and "Quitar del mapa"; drag nodes; counter drawn as `Sala (5)` opening its list; "Ocultar personajes" control per map; the editor shows `Ubicación: Taberna` (or the map name, or "sin colocar").
- [ ] **Step 4:** Test passes; headless check by mouse and keyboard.

### Task 11: Search and "Localizar"

**Files:** Modify `src/ui/places.js`, `src/main.js`, `src/ui/characters.js` (messages per tab), `src/ui/search.js` (no API change); test `tests/boardView.test.js`.

**Produces:** `matchSequence(role): [{mapId, layerId, id}]` in `boardView.js` (placed characters, by map then layer then name order of the list); `mountPlaces(...)` returns also `{locate(id): 'ok' | 'unplaced', nextMatch()}`.

- [ ] **Step 1:** Test the order of `matchSequence`, grouped members included.
- [ ] **Step 2:** It fails. **Step 3:** Implement: on "Mapas", search dims non-matches, Enter cycles matches switching map and layer, "Localizar" switches, centres and pulses; unplaced message "Ese personaje no está colocado en ningún mapa.". A hidden layer or hidden character is shown again by locating. On "Relaciones", everything as today.
- [ ] **Step 4:** Headless check on both tabs. **Phase gate.**

---

## Phase 5: relations and groups

### Task 12: Relations on maps

**Files:** Modify `src/model/boardView.js`, `src/ui/places.js`, `src/ui/map.js` (export `strokeEdges`, `drawEdgeLabel`); test `tests/boardView.test.js`.

**Produces:** `boardEdges(role, nodes, {selectedId, showAll, always}): edge[]` with the edge shape of `buildModel`.

- [ ] **Step 1:** Test: no edges by default; `always: [a]` gives only a's; `showAll` gives all pairs among nodes; grouped and counted characters have none.
- [ ] **Step 2:** It fails. **Step 3:** Implement; click on a character offers "Ver relaciones" and "Iniciar grupo"; checkboxes "Ver todas las relaciones" and, for the selected character, "Mostrar siempre sus relaciones", saved with `store.setMapView`.
- [ ] **Step 4:** Test passes; headless check.

### Task 13: Groups

**Files:** Create `src/ui/groups.js` (member dialog); modify `src/model/boardView.js`, `src/ui/places.js`; test `tests/boardView.test.js`.

- [ ] **Step 1:** Test: `groups` items `{id, name, x, y, layerId, opacity, ids, label: 'Guardias (2)'}`; members hidden on the map are not counted.
- [ ] **Step 2:** It fails. **Step 3:** Implement: "Iniciar grupo" asks the name; drop on the circle adds; dragging the circle moves the group; pressing it lists members with "Sacar del grupo" and "Añadir…"; keyboard equivalents in the same menus.
- [ ] **Step 4:** Headless check; search and "Localizar" highlight and open the group. **Phase gate.**

---

## Phase 6: "Aplicar a las escenas siguientes"

### Task 14: Apply model

**Files:** Create `src/model/apply.js`; test `tests/apply.test.js`.

**Consumes:** `setContent`, `placedOn`.

**Produces:** `planApply(role, {mapId, layerId?, placeId?}): change[]` and `planPlaceDeletion(role, {mapId, layerId, placeId}): change[]` with `change = {sceneId, element: 'layer' | 'place', id, layerId, name, kind: 'add' | 'overwrite' | 'restore' | 'delete', ask: boolean, placed: number}`; `applyChanges(role, target, changes)` (only the changes passed; one journalled edit inside `store.commit`).

Rules: scenes after the one on screen only. Missing and not in `deleted`: `add`, `ask: false`. Missing and in `deleted`: `restore`, ask. Different: `overwrite`, ask (a layer differs by name or background). Only in the later scene, for layer or map scope: `delete`, ask. A place whose layer is missing adds the layer (name, no background) first; if the layer is in `deleted`: `restore`, ask. In `planPlaceDeletion` an identical copy is `delete` with `ask: false`.

- [ ] **Step 1: Failing tests**, one per rule, plus:

```js
const plan = planApply(role, { mapId });
expect(plan.every((c) => role.scenes.findIndex((s) => s.id === c.sceneId) > 0)).toBe(true);
applyChanges(role, { mapId }, plan.filter((c) => !c.ask));
expect(role.spots).toEqual(spotsBefore);
// removing a layer in a later scene unplaces those on it, and `placed` says how many
```

- [ ] **Step 2:** `npx vitest run tests/apply.test.js` fails. **Step 3:** Implement. **Step 4:** `npm test` passes.

### Task 15: Apply screen

**Files:** Create `src/ui/applyDialog.js`; modify `src/ui/places.js`, `src/ui/layers.js`, `src/ui/placeList.js`.

- [ ] **Step 1:** Test `decide(changes, answer)` in `apply.js`: "same for the rest" answers only the same `kind`; cancel returns null.
- [ ] **Step 2:** It fails. **Step 3:** Implement: "Aplicar a las siguientes" on the selected place, on each layer and on the map; one question per conflict with scene name, element, "Sobrescribir"/"Borrar"/"Recuperar", "Dejar como está", "Hacer lo mismo con las demás", "Cancelar"; the count of characters that would be unplaced; all answers are collected before the single commit. Deleting a place offers "Borrar también en las escenas siguientes". With nothing to do: "Las escenas siguientes ya están así.".
- [ ] **Step 4:** Headless check with 30 scenes: apply, conflicts, cancel, one undo. **Phase gate.**

---

## Phase 7: changes, export, example, docs

### Task 16: "Ver cambios" on maps

**Files:** Modify `src/model/changes.js`, `src/model/settings.js` (view `places`), `src/ui/options.js` (label "Mapas físicos"), `src/ui/places.js`; tests `changes`, `settings`.

- [ ] **Step 1:** Test: `sceneChanges(role).moved` has ids whose spot or group (membership, layer, position) differ from the scene before; empty on the first scene; `getChangeViews().places` defaults to true.
- [ ] **Step 2:** It fails. **Step 3:** Implement; rings as on the relation map for `moved` and `characters`, on the group or counter when inside one. **Step 4:** Tests pass.

### Task 17: PNG export

**Files:** Modify `src/ui/places.js`, `src/main.js` (`onExport` by active tab).

- [ ] **Step 1:** Test `exportArea(board, images)` in `boardView.js`: the union of backgrounds, places and nodes plus a 40 px margin; null when empty.
- [ ] **Step 2:** It fails. **Step 3:** Implement with the size limits of `exportCanvas` in `map.js`; hidden layers and characters are left out. **Step 4:** Headless: export both tabs.

### Task 18: Example, tutorial, docs, final check

**Files:** Modify `src/ui/example.js`, `src/ui/tutorial.js`, `README.md`, `tests/example.test.js`, `CLAUDE.md` (handover), `docs/README.md`, `docs/testing.md`, `docs/conversations.md`, `docs/progress.md`.

- [ ] **Step 1:** Test: the example role has one map with at least two places and two characters placed, and one of them is elsewhere in scene 2.
- [ ] **Step 2:** It fails. **Step 3:** Implement the example, a tutorial step "Mapas" and README lines.
- [ ] **Step 4:** `npm test`, `npm run build`, `npm run bench`, `npm run bench:browser`; earlier phase checks again; axe scan of the new screens; switching scenes under 100 ms on the campaign profile.
- [ ] **Step 5:** One independent review of the whole branch; fix with a failing check first. **Phase gate.** `npm run build:exe` and merging only when the user asks.
