// Fog of war: covering, uncovering, shapes, and uncovering in the later scenes.
import { describe, it, expect } from 'vitest';
import { createRole } from '../src/model/role.js';
import { newScene, duplicateScene, showScene } from '../src/model/timeline.js';
import { addMap, contentOf, deleteMap } from '../src/model/maps.js';
import { createStore } from '../src/model/store.js';
import { addFog, applyFog, coverAll, revealAll, fogOf, isCovered, nearSegment, makeStroke, shapeFromPlace, fogShape, PIN_REVEAL } from '../src/model/fog.js';

const rect = (x, y, w, h) => ({ type: 'rect', x, y, w, h });

function setup() {
  const role = createRole('R');
  const mapId = addMap(role, 'Ciudad').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  return { role, mapId, layerId };
}
const covered = (role, mapId, layerId, point) => isCovered(fogOf(role, mapId, layerId)?.ops ?? [], point);

describe('fog of a layer', () => {
  it('starts uncovered', () => {
    const { role, mapId, layerId } = setup();
    expect(fogOf(role, mapId, layerId)).toBeNull();
    expect(isCovered([], [0, 0])).toBe(false);
  });

  it('lets the last action on a point decide', () => {
    const { role, mapId, layerId } = setup();
    coverAll(role, mapId, layerId);
    addFog(role, mapId, layerId, false, rect(0, 0, 100, 100));
    addFog(role, mapId, layerId, true, { type: 'circle', x: 50, y: 50, r: 10 });
    expect(covered(role, mapId, layerId, [50, 50])).toBe(true);
    expect(covered(role, mapId, layerId, [10, 10])).toBe(false);
    expect(covered(role, mapId, layerId, [500, 500])).toBe(true);
  });

  it('covers what lies within the radius of a stroke', () => {
    const ops = [{ id: 'a', cover: true, shape: { type: 'stroke', r: 10, points: [[0, 0], [100, 0]] } }];
    expect(isCovered(ops, [50, 9])).toBe(true);
    expect(isCovered(ops, [50, 11])).toBe(false);
  });

  it('records nothing when a reveal or "cover all" changes nothing', () => {
    const store = createStore();
    let mapId;
    store.commit((r) => (mapId = addMap(r, 'M').id));
    const layerId = contentOf(store.activeRole(), mapId).layers[0].id;
    const quiet = createStore({ roles: [store.activeRole()], activeId: store.activeRole().id });
    quiet.commit((r) => addFog(r, mapId, layerId, false, rect(0, 0, 10, 10)), { ifChanged: true });
    quiet.commit((r) => revealAll(r, mapId, layerId), { ifChanged: true });
    expect(quiet.canUndo()).toBe(false);
    quiet.commit((r) => coverAll(r, mapId, layerId), { ifChanged: true });
    quiet.undo();
    quiet.commit((r) => coverAll(r, mapId, layerId), { ifChanged: true });
    quiet.commit((r) => coverAll(r, mapId, layerId), { ifChanged: true });
    quiet.undo();
    expect(quiet.canUndo()).toBe(false);
  });

  it('belongs to the scene: a new or duplicated one keeps it, and editing one leaves the other', () => {
    const { role, mapId, layerId } = setup();
    coverAll(role, mapId, layerId);
    const first = role.sceneId;
    for (const make of [() => newScene(role), () => duplicateScene(role, first)]) {
      make();
      expect(covered(role, mapId, layerId, [0, 0])).toBe(true);
      addFog(role, mapId, layerId, false, rect(-5, -5, 10, 10));
      expect(covered(role, mapId, layerId, [0, 0])).toBe(false);
      showScene(role, first);
      expect(covered(role, mapId, layerId, [0, 0])).toBe(true);
    }
  });

  it('is restored by undo, "reveal all" included', () => {
    const store = createStore();
    let mapId;
    store.commit((r) => (mapId = addMap(r, 'M').id));
    const layerId = contentOf(store.activeRole(), mapId).layers[0].id;
    const at = () => covered(store.activeRole(), mapId, layerId, [0, 0]);
    store.commit((r) => coverAll(r, mapId, layerId));
    store.commit((r) => revealAll(r, mapId, layerId));
    expect(at()).toBe(false);
    store.undo();
    expect(at()).toBe(true);
    store.undo();
    expect(at()).toBe(false);
  });

  it('goes with its map and comes back with undo', () => {
    const store = createStore();
    let mapId;
    store.commit((r) => (mapId = addMap(r, 'M').id));
    const layerId = contentOf(store.activeRole(), mapId).layers[0].id;
    store.commit((r) => coverAll(r, mapId, layerId));
    store.commit((r) => deleteMap(r, mapId));
    expect(store.activeRole().fog).toEqual({});
    store.undo();
    expect(covered(store.activeRole(), mapId, layerId, [0, 0])).toBe(true);
  });
});

describe('fog shapes', () => {
  it('takes the shape of a place, and a circle around a pin', () => {
    expect(shapeFromPlace(rect(1, 2, 3, 4))).toEqual(rect(1, 2, 3, 4));
    expect(shapeFromPlace({ type: 'pin', x: 5, y: 6 })).toEqual({ type: 'circle', x: 5, y: 6, r: PIN_REVEAL });
  });

  it('thins a stroke, rounds it to whole units and caps its points', () => {
    expect(makeStroke([[0.4, 0.6], [100.5, 0]], 20).points).toEqual([[0, 1], [101, 0]]);
    expect(makeStroke([[0, 0], [1, 0], [2, 0], [10, 0], [11, 0]], 20).points).toEqual([[0, 0], [10, 0], [11, 0]]);
    const long = Array.from({ length: 5000 }, (_, i) => [i * 100, 0]);
    const { points } = makeStroke(long, 20);
    expect(points.length).toBe(2000);
    expect(points.at(-1)).toEqual(long.at(-1));
  });
});

describe('applying fog to the following scenes', () => {
  // Three scenes with the whole layer covered; scene 1 is shown.
  function covering() {
    const made = setup();
    const { role, mapId, layerId } = made;
    coverAll(role, mapId, layerId);
    const first = role.sceneId;
    newScene(role);
    newScene(role);
    showScene(role, first);
    return made;
  }
  const inScene = (role, i, mapId, layerId, point) => isCovered(role.scenes[i].fog[mapId]?.[layerId]?.ops ?? [], point);
  const reveal = (role, mapId, layerId, x) => addFog(role, mapId, layerId, false, rect(x, 0, 10, 10));

  it('adds what is uncovered here to what is uncovered there', () => {
    const { role, mapId, layerId } = covering();
    showScene(role, role.scenes[1].id);
    reveal(role, mapId, layerId, 100);
    showScene(role, role.scenes[0].id);
    reveal(role, mapId, layerId, 0);
    expect(applyFog(role, { mapId, layerId })).toBe(2);
    expect([inScene(role, 1, mapId, layerId, [5, 5]), inScene(role, 1, mapId, layerId, [105, 5])]).toEqual([false, false]);
    expect(inScene(role, 2, mapId, layerId, [5, 5])).toBe(false);
    expect(inScene(role, 2, mapId, layerId, [105, 5])).toBe(true);
  });

  it('never covers anything again', () => {
    const { role, mapId, layerId } = covering();
    showScene(role, role.scenes[1].id);
    reveal(role, mapId, layerId, 0);
    showScene(role, role.scenes[0].id);
    reveal(role, mapId, layerId, 0);
    addFog(role, mapId, layerId, true, rect(0, 0, 10, 10));
    applyFog(role, { mapId, layerId });
    expect(inScene(role, 1, mapId, layerId, [5, 5])).toBe(false);
    expect(inScene(role, 2, mapId, layerId, [5, 5])).toBe(true);
  });

  it('does not spread what was never covered here', () => {
    const { role, mapId, layerId } = covering();
    revealAll(role, mapId, layerId);
    addFog(role, mapId, layerId, true, rect(0, 0, 10, 10));
    expect(applyFog(role, { mapId })).toBe(0);
    expect(inScene(role, 1, mapId, layerId, [500, 500])).toBe(true);
  });

  it('stays small when applied scene after scene', () => {
    const { role, mapId, layerId } = covering();
    for (let i = 3; i < 30; i++) newScene(role);
    showScene(role, role.scenes[0].id);
    for (let i = 0; i < 29; i++) {
      showScene(role, role.scenes[i].id);
      reveal(role, mapId, layerId, i * 20);
      applyFog(role, { mapId, layerId });
    }
    expect(role.scenes[29].fog[mapId][layerId].ops.length).toBe(30); // the cover and each reveal once
    expect(inScene(role, 29, mapId, layerId, [5, 5])).toBe(false);
  });

  it('leaves the later scenes alone for a layer with no fog here', () => {
    const { role, mapId, layerId } = covering();
    revealAll(role, mapId, layerId);
    expect(applyFog(role, { mapId })).toBe(0);
    expect(inScene(role, 1, mapId, layerId, [5, 5])).toBe(true);
  });

  it('does not grow when applied twice', () => {
    const { role, mapId, layerId } = covering();
    reveal(role, mapId, layerId, 0);
    applyFog(role, { mapId, layerId });
    const once = role.scenes[1].fog[mapId][layerId];
    expect(applyFog(role, { mapId, layerId })).toBe(0);
    expect(role.scenes[1].fog[mapId][layerId]).toBe(once);
    reveal(role, mapId, layerId, 100);
    applyFog(role, { mapId, layerId });
    expect(role.scenes[1].fog[mapId][layerId].ops.length).toBe(once.ops.length + 1);
    expect(inScene(role, 1, mapId, layerId, [105, 5])).toBe(false);
  });

  it('keeps sharing fog between the scenes that shared it, as one undo step', () => {
    const store = createStore();
    let mapId;
    store.commit((r) => (mapId = addMap(r, 'M').id));
    const layerId = contentOf(store.activeRole(), mapId).layers[0].id;
    store.commit((r) => coverAll(r, mapId, layerId));
    const first = store.activeRole().sceneId;
    store.commit((r) => newScene(r));
    store.commit((r) => newScene(r));
    store.showScene(first);
    store.commit((r) => addFog(r, mapId, layerId, false, rect(0, 0, 10, 10)));
    store.commit((r) => applyFog(r, { mapId }), { ifChanged: true });
    const { scenes } = store.activeRole();
    expect(scenes[1].fog[mapId][layerId]).toBe(scenes[2].fog[mapId][layerId]);
    store.undo();
    for (const i of [1, 2]) expect(inScene(store.activeRole(), i, mapId, layerId, [5, 5])).toBe(true);
  });
});

describe('the shape a fog tool makes', () => {
  const places = [{ shape: rect(0, 0, 100, 100) }, { shape: { type: 'pin', x: 10, y: 10 } }];

  it('takes two corners for a rectangle and three points for a polygon', () => {
    expect(fogShape('rect', [[10, 20], [0, 0]])).toEqual(rect(0, 0, 10, 20));
    expect(fogShape('rect', [[5, 5], [5, 5]])).toBeNull();
    expect(fogShape('polygon', [[0, 0], [100, 0]])).toBeNull();
    expect(fogShape('polygon', [[0, 0], [100, 0], [0, 100]]).type).toBe('polygon');
  });

  it('makes a stroke of the brush size', () => {
    expect(fogShape('brush', [[0, 0], [50, 0]], 25)).toEqual({ type: 'stroke', r: 25, points: [[0, 0], [50, 0]] });
  });

  it('takes the innermost place under a point, or nothing', () => {
    expect(fogShape('place', [[10, 10]], 0, places)).toEqual({ type: 'circle', x: 10, y: 10, r: PIN_REVEAL });
    expect(fogShape('place', [[90, 90]], 0, places)).toEqual(rect(0, 0, 100, 100));
    expect(fogShape('place', [[500, 500]], 0, places)).toBeNull();
  });
});

describe('fog that looks covered is covered', () => {
  it('counts the middle of a star, painted solid, as inside it', () => {
    const star = [[0, -100], [59, 81], [-95, -31], [95, -31], [-59, 81]];
    const ops = [{ id: 'a', cover: true, shape: { type: 'polygon', points: star } }];
    expect(isCovered(ops, [0, 0])).toBe(true);
    expect(isCovered(ops, [0, -60])).toBe(true); // one of its points
    expect(isCovered(ops, [90, 90])).toBe(false);
  });

  it('turns a brush that ends where it began into one dab, which paints', () => {
    expect(makeStroke([[10, 10], [18, 10], [10, 10]], 150).points).toEqual([[10, 10]]);
  });
});

describe('how far a point is from a stroke of fog', () => {
  it('is measured to the nearest point of the segment, ends included', () => {
    const near = (p) => nearSegment(p, [100, 100], [200, 200], 10);
    for (const p of [[150, 150], [157, 143], [143, 157], [95, 95], [205, 205]]) expect(near(p), String(p)).toBe(true);
    for (const p of [[160, 140], [140, 160], [90, 90], [210, 210], [250, 250]]) expect(near(p), String(p)).toBe(false);
  });
});
