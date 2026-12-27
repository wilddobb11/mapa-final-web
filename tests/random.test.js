// Thousands of random edits that mix everything. Whatever the order, the list stays sound, and undo, the
// file and the autosave give it back exactly. A failure prints its seed, to repeat it.
import 'fake-indexeddb/auto';
import { describe, it, expect, afterAll } from 'vitest';
import { createStore } from '../src/model/store.js';
import { openStorage } from '../src/model/storage.js';
import { RoleError, addCharacter, removeCharacter, updateCharacter, setRelation, setStatus, saveStatusDef, removeStatusDef } from '../src/model/role.js';
import { newScene, duplicateScene, deleteScene, moveScene, showScene, DEAD_ID } from '../src/model/timeline.js';
import { addMap, moveMap, deleteMap, addLayer, deleteLayer, moveLayer, renameLayer, addPlace, removePlace, updatePlace, contentOf, addImage, setBackground } from '../src/model/maps.js';
import { placeCharacter, unplaceCharacter, createGroup, addToGroup, removeFromGroup, setSecret } from '../src/model/placement.js';
import { addFog, coverAll, revealAll, applyFog, makeStroke } from '../src/model/fog.js';
import { addMark, eraseMarks, moveMark, removeMark, setFill, drawingOf } from '../src/model/drawing.js';
import { planApply, applyChanges } from '../src/model/apply.js';
import { serializeRole, parseRole } from '../src/model/fileFormat.js';
import { toCloud, fromCloud } from '../src/cloud/roleContent.js';
import { addAttribute, renameAttribute, removeAttribute, addCategory, updateCategory, removeCategory, assign } from '../src/model/attributes.js';
import { addMission, updateMission, deleteMission, closeMission, reopenMission } from '../src/model/missions.js';

function random(seed) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n) => Math.floor(next() * n);
  return { next, int, pick: (list) => list[int(list.length)], some: (p) => next() < p };
}

const none = Symbol('nothing to act on');
// RANDOM_SCALE=50 npx vitest run tests/random.test.js for a long hunt.
const SCALE = Number(process.env.RANDOM_SCALE ?? 1);
const seeds = (first, n) => Array.from({ length: n * SCALE }, (_, i) => first + i);
const done = new Map(); // action number -> times it changed something

// One random edit of the role on screen.
function actions(rand) {
  const { int, pick, some } = rand;
  const need = (x) => {
    if (x === undefined) throw none;
    return x;
  };
  const character = (role) => need(pick(role.characters)).id;
  const at = () => [int(2000) - 500, int(2000) - 500];
  const color = () => pick(['#112233', '#ff0000', '#00ff00']);
  const rect = () => ({ type: 'rect', x: int(1000), y: int(1000), w: 10 + int(300), h: 10 + int(300) });
  const place = (role) => {
    const map = need(pick(role.maps));
    const layer = pick(contentOf(role, map.id).layers);
    return { mapId: map.id, layer, layerId: layer.id };
  };
  const mark = (role) => {
    const p = place(role);
    return { ...p, mark: need(pick(drawingOf(role, p.mapId, p.layerId)?.marks ?? [])) };
  };
  const points = () => {
    let [x, y] = at();
    return Array.from({ length: 1 + int(12) }, () => [(x += int(80) - 40), (y += int(80) - 40)]);
  };
  const apply = (role, target) => applyChanges(role, target, planApply(role, target).filter(() => some(0.8)));
  const attribute = (r) => need(pick(r.attributes));
  const category = (r) => {
    const a = attribute(r);
    return [a.id, need(pick(a.categories)).id];
  };
  const mission = (r) => need(pick(r.missions)).id;
  // A mission needs a place of the scene on screen.
  const spot = (r) => {
    const places = r.maps.flatMap((map) => contentOf(r, map.id).layers.flatMap((layer) => layer.places.map((p) => ({ mapId: map.id, placeId: p.id }))));
    return { name: `T${int(99)}`, description: '', ...need(pick(places)), requirements: [{ key: 'k', op: 'min', value: String(int(9)) }] };
  };
  return [
    (r) => addCharacter(r, { name: `P${int(1e6)}`, color: color() }),
    (r) => removeCharacter(r, character(r)),
    (r) => updateCharacter(r, character(r), { properties: [{ key: 'k', value: String(int(9)) }] }),
    (r) => setRelation(r, character(r), character(r), { value: int(21) - 10, type: pick(['', 'amigos', 'rivales']) }, some(0.5)),
    (r) => setStatus(r, character(r), pick([DEAD_ID, ...r.statusDefs.map((d) => d.id)]), some(0.6)),
    (r) => saveStatusDef(r, { name: `E${int(20)}`, color: color(), symbol: '*' }),
    (r) => removeStatusDef(r, need(pick(r.statusDefs.filter((d) => d.id !== DEAD_ID))).id),
    (r) => newScene(r),
    (r) => duplicateScene(r, pick(r.scenes).id),
    (r) => deleteScene(r, pick(r.scenes).id),
    (r) => moveScene(r, pick(r.scenes).id, int(r.scenes.length)),
    (r) => addMap(r, `M${int(100)}`),
    (r) => deleteMap(r, need(pick(r.maps)).id),
    (r) => moveMap(r, need(pick(r.maps)).id, int(r.maps.length)),
    (r) => addLayer(r, need(pick(r.maps)).id, `C${int(100)}`),
    (r) => deleteLayer(r, place(r).mapId, place(r).layerId),
    (r) => {
      const p = place(r);
      moveLayer(r, p.mapId, p.layerId, int(3));
    },
    (r) => {
      const p = place(r);
      renameLayer(r, p.mapId, p.layerId, `N${int(9)}`);
    },
    (r) => {
      const p = place(r);
      setBackground(r, p.mapId, p.layerId, some(0.3) ? null : addImage(r, { dataUrl: 'data:image/png;base64,AAAA', width: 100, height: 80 }));
    },
    (r) => {
      const p = place(r);
      addPlace(r, p.mapId, p.layerId, { name: `L${int(100)}`, color: color(), shape: rect() });
    },
    (r) => {
      const p = place(r);
      updatePlace(r, p.mapId, p.layerId, need(pick(p.layer.places)).id, some(0.5) ? { shape: rect() } : { secret: some(0.5) });
    },
    (r) => {
      const p = place(r);
      removePlace(r, p.mapId, p.layerId, need(pick(p.layer.places)).id);
    },
    (r) => {
      const p = place(r);
      const [x, y] = at();
      placeCharacter(r, character(r), { mapId: p.mapId, layerId: p.layerId, x, y });
    },
    (r) => unplaceCharacter(r, character(r)),
    (r) => createGroup(r, `G${int(99)}`, need(pick(r.characters.filter((c) => r.spots[c.id]))).id),
    (r) => addToGroup(r, need(pick(r.groups)).id, character(r)),
    (r) => {
      const group = need(pick(r.groups));
      removeFromGroup(r, group.id, pick(group.members));
    },
    (r) => setSecret(r, character(r), some(0.5)),
    (r) => {
      const p = place(r);
      addFog(r, p.mapId, p.layerId, some(0.5), some(0.5) ? rect() : makeStroke(points(), 20));
    },
    (r) => {
      const p = place(r);
      (some(0.5) ? coverAll : revealAll)(r, p.mapId, p.layerId);
    },
    (r) => {
      // Aimed at a map that has fog, after revealing something there, so that there is something to apply.
      // It only counts when a later scene changed.
      const [mapId, layers] = need(pick(Object.entries(r.fog)));
      const layerId = need(pick(Object.keys(layers)));
      addFog(r, mapId, layerId, false, rect());
      if (!applyFog(r, { mapId, layerId: some(0.5) ? layerId : undefined })) throw none;
    },
    (r) => {
      const p = place(r);
      addMark(r, p.mapId, p.layerId, { kind: 'stroke', color: color(), width: pick([3, 8, 20]), points: points() });
    },
    (r) => {
      const p = place(r);
      const [x, y] = at();
      addMark(
        r, p.mapId, p.layerId,
        some(0.5)
          ? { kind: 'text', color: color(), size: 28, x, y, text: `T${int(99)}` }
          : { kind: 'shape', color: color(), width: 8, filled: some(0.5), shape: rect() },
      );
    },
    (r) => {
      // Starting on a mark, so that there is ink to rub out.
      const m = mark(r);
      const { shape, points: path, x, y, dx = 0, dy = 0 } = m.mark;
      const [px, py] = path?.[0] ?? (shape ? [shape.x ?? shape.points[0][0], shape.y ?? shape.points[0][1]] : [x, y]);
      eraseMarks(r, m.mapId, m.layerId, { r: pick([10, 25, 60]), points: [[px + dx, py + dy], [px + dx + int(80), py + dy + int(80)]] });
    },
    (r) => {
      const m = mark(r);
      moveMark(r, m.mapId, m.layerId, m.mark.id, int(200) - 100, int(200) - 100);
    },
    (r) => {
      const m = mark(r);
      removeMark(r, m.mapId, m.layerId, m.mark.id);
    },
    (r) => {
      const p = place(r);
      setFill(r, p.mapId, p.layerId, some(0.3) ? null : color());
    },
    (r) => apply(r, { mapId: need(pick(r.maps)).id }),
    (r) => {
      const p = place(r);
      apply(r, { mapId: p.mapId, layerId: p.layerId });
    },
    (r) => addMission(r, spot(r)),
    (r) => updateMission(r, mission(r), spot(r)),
    (r) => closeMission(r, mission(r), pick(['done', 'failed']), pick(['', 'n'])),
    (r) => reopenMission(r, mission(r)),
    (r) => deleteMission(r, mission(r)),
    (r) => addAttribute(r, `A${int(20)}`),
    (r) => renameAttribute(r, attribute(r).id, `A${int(20)}`),
    (r) => removeAttribute(r, attribute(r).id),
    (r) => addCategory(r, attribute(r).id, `K${int(20)}`, some(0.5) ? color() : undefined),
    (r) => updateCategory(r, ...category(r), some(0.5) ? { name: `K${int(20)}` } : { color: color() }),
    (r) => removeCategory(r, ...category(r)),
    (r) => assign(r, r.characters.filter(() => some(0.5)).map((c) => c.id), ...category(r)),
    (r) => {
      // Someone who has a category, so that there is one to take away.
      const { id, categories } = need(pick(r.characters.filter((c) => Object.keys(c.categories ?? {}).length)));
      assign(r, [id], pick(Object.keys(categories)), null);
    },
  ];
}

// The list as a file holds it, whichever scene is on screen.
function snapshot(role) {
  const shown = role.sceneId;
  showScene(role, role.scenes[0].id);
  const file = serializeRole(role);
  showScene(role, shown);
  // The order of the relations in a table means nothing, and undo may change it.
  return JSON.stringify({ ...file, tablas: file.tablas.map((table) => [...table].sort((a, b) => a[0] - b[0] || a[1] - b[1])) });
}

function sound(role) {
  const ids = new Set(role.characters.map((c) => c.id));
  const maps = new Set(role.maps.map((m) => m.id));
  expect(role.scenes.map((s) => s.id)).toContain(role.sceneId);
  const categories = new Map(role.attributes.map((a) => [a.id, a.categories.map((c) => c.id)]));
  for (const c of role.characters) for (const [id, categoryId] of Object.entries(c.categories ?? {})) expect(categories.get(id)).toContain(categoryId);
  for (const scene of role.scenes) {
    for (const [mapId, content] of Object.entries(scene.maps)) {
      expect(maps).toContain(mapId);
      expect(content.layers.length).toBeGreaterThan(0);
    }
    for (const at of [...Object.values(scene.spots), ...scene.groups]) {
      expect(scene.maps[at.mapId]?.layers.map((l) => l.id)).toContain(at.layerId);
    }
    for (const id of [...Object.keys(scene.spots), ...scene.groups.flatMap((g) => g.members), ...Object.keys(scene.statuses)]) expect(ids).toContain(id);
    for (const key of Object.keys(scene.relations)) for (const id of key.split('|')) expect(ids).toContain(id);
  }
}

// Runs one campaign. `check` looks at the state now and then.
async function campaign(seed, steps, check) {
  const rand = random(seed);
  const list = actions(rand);
  const store = createStore();
  const before = []; // snapshot before each undo step still in the history
  store.commit((r) => {
    for (let i = 0; i < 6; i++) addCharacter(r, { name: `Base ${i}`, color: '#336699' });
    addMap(r, 'Inicio');
    newScene(r);
  });
  for (let step = 0; step < steps; step++) {
    const role = store.activeRole();
    if (rand.some(0.15)) store.showScene(rand.pick(role.scenes).id);
    const was = snapshot(role);
    const revision = store.revisionOf(role.id);
    const number = rand.int(list.length);
    const action = list[number];
    try {
      store.commit(action, { ifChanged: true });
    } catch (error) {
      // An edit that is refused leaves nothing behind.
      if (error !== none && !(error instanceof RoleError)) throw error;
      expect(snapshot(role)).toBe(was);
      continue;
    }
    if (store.revisionOf(role.id) !== revision) {
      before.push(was);
      done.set(number, (done.get(number) ?? 0) + 1);
    }
    sound(role);
    if (step % 25 === 24) await check(store, before);
  }
}

describe('random campaigns', () => {
  afterAll(() => {
    // Every kind of edit must have happened, or the campaigns prove less than they seem to.
    const kinds = actions(random(0)).length;
    const never = [...Array(kinds).keys()].filter((n) => !done.has(n));
    expect(never, 'kinds of edit that never changed anything').toEqual([]);
  });

  it.each(seeds(1, 8))('undo and redo give back each step (seed %i)', async (seed) => {
    await campaign(seed, 300, async (store, before) => {
      const after = []; // what each redo must give back
      for (let i = 0; i < 10 && after.length < before.length && store.canUndo(); i++) {
        after.push(snapshot(store.activeRole()));
        store.undo();
        expect(snapshot(store.activeRole())).toBe(before.at(-after.length));
        sound(store.activeRole());
      }
      // There, back and there again; the campaign then goes on from the undone state, emptying "redo".
      const redone = after.length;
      for (let i = redone - 1; i >= 0; i--) {
        expect(store.redo()).toBe(true);
        expect(snapshot(store.activeRole())).toBe(after[i]);
        sound(store.activeRole());
      }
      for (let i = 0; i < redone; i++) {
        store.undo();
        expect(snapshot(store.activeRole())).toBe(before.pop());
        sound(store.activeRole());
      }
    });
  }, 120000);

  it.each(seeds(1001, 4))('the file and the cloud give back the same list (seed %i)', async (seed) => {
    await campaign(seed, 300, async (store) => {
      const role = store.activeRole();
      const file = snapshot(role);
      const loaded = parseRole(JSON.parse(file));
      expect(snapshot(loaded)).toBe(file);
      sound(loaded);
      const { text, images } = toCloud(role);
      const back = fromCloud(text, { id: role.id, revision: 1, modifiedAt: 0, images });
      expect(serializeRole(back)).toEqual(serializeRole(role));
      expect(toCloud(back).text).toBe(text);
      sound(back);
    });
  }, 120000);

  it.each(seeds(2001, 4))('the autosave gives back the same list (seed %i)', async (seed) => {
    const name = `random-${seed}`;
    let storage = await openStorage({ name });
    let saved = null;
    await campaign(seed, 300, async (store) => {
      // Saved in the middle of going back and forth.
      for (let i = 0; i < 5; i++) store.undo();
      for (let i = 0; i < 3; i++) store.redo();
      const { roles, activeId } = store.getState();
      await storage.save({ roles, activeId, dirtyIds: [], changedIds: [activeId] });
      storage.close();
      storage = await openStorage({ name });
      const loaded = await storage.load();
      expect(loaded.status).toBe('ok');
      saved = loaded.roles[0];
      expect(snapshot(saved)).toBe(snapshot(store.activeRole()));
      sound(saved);
    });
    expect(saved).not.toBeNull();
    storage.close();
  }, 120000);
});
