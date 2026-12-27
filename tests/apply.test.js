// Taking a map, a layer or a place to the later scenes: what it would change, what it asks, and that one undo takes it back.
import { describe, it, expect } from 'vitest';
import { createRole, addCharacter } from '../src/model/role.js';
import { newScene, showScene, currentScene } from '../src/model/timeline.js';
import { addMap, contentOf, addLayer, renameLayer, deleteLayer, addPlace, updatePlace, removePlace, addImage, setBackground } from '../src/model/maps.js';
import { placeCharacter } from '../src/model/placement.js';
import { addMark, removeMark, setFill, drawingOf, moveMark } from '../src/model/drawing.js';
import { createJournal, recordInto, revert } from '../src/model/journal.js';
import { planApply, planPlaceDeletion, applyChanges, decide } from '../src/model/apply.js';

const square = (x) => ({ type: 'rect', x, y: 0, w: 100, h: 100 });

// Three scenes with one map; the first one is shown.
function setup() {
  const role = createRole('R');
  const mapId = addMap(role, 'Ciudad').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  const place = addPlace(role, mapId, layerId, { name: 'Pozo', color: '#000000', shape: square(0) });
  newScene(role);
  newScene(role);
  const [one, two, three] = role.scenes.map((s) => s.id);
  showScene(role, one);
  const on = (sceneId, fn) => {
    showScene(role, sceneId);
    const result = fn();
    showScene(role, one);
    return result;
  };
  const places = (sceneId) => role.scenes.find((s) => s.id === sceneId).maps[mapId].layers.find((l) => l.id === layerId).places;
  return { role, mapId, layerId, place, one, two, three, on, places };
}

const brief = (plan) => plan.map((c) => [c.sceneId, c.element, c.kind, c.ask, c.name]);

describe('planApply', () => {
  it('has nothing to do when the later scenes are already the same', () => {
    const { role, mapId } = setup();
    expect(planApply(role, { mapId })).toEqual([]);
  });

  it('adds what a later scene lacks without asking, and looks only forward', () => {
    const { role, mapId, layerId, two, three } = setup();
    const bridge = addPlace(role, mapId, layerId, { name: 'Puente', color: '#000000', shape: square(200) });
    expect(brief(planApply(role, { mapId, layerId, placeId: bridge.id }))).toEqual([
      [two, 'place', 'add', false, 'Puente'],
      [three, 'place', 'add', false, 'Puente'],
    ]);
    showScene(role, three);
    expect(planApply(role, { mapId })).toEqual([]);
  });

  it('asks before overwriting a different version or recovering a deleted one', () => {
    const { role, mapId, layerId, place, two, three, on } = setup();
    on(two, () => updatePlace(role, mapId, layerId, place.id, { name: 'Pozo seco' }));
    on(three, () => removePlace(role, mapId, layerId, place.id));
    expect(brief(planApply(role, { mapId, layerId, placeId: place.id }))).toEqual([
      [two, 'place', 'overwrite', true, 'Pozo'],
      [three, 'place', 'restore', true, 'Pozo'],
    ]);
  });

  it('asks about what only a later scene has, but not when one place is applied', () => {
    const { role, mapId, layerId, place, two, on } = setup();
    on(two, () => addPlace(role, mapId, layerId, { name: 'Noria', color: '#000000', shape: square(300) }));
    expect(planApply(role, { mapId, layerId, placeId: place.id })).toEqual([]);
    expect(brief(planApply(role, { mapId, layerId }))).toEqual([[two, 'place', 'delete', true, 'Noria']]);
  });

  it('treats a layer that differs by name or background as a different version', () => {
    const { role, mapId, layerId, two, three, on } = setup();
    on(two, () => renameLayer(role, mapId, layerId, 'Calles'));
    on(three, () => setBackground(role, mapId, layerId, addImage(role, { dataUrl: 'data:image/png;base64,AA==', width: 1, height: 1 })));
    expect(brief(planApply(role, { mapId, layerId }))).toEqual([
      [two, 'layer', 'overwrite', true, 'Capa 1'],
      [three, 'layer', 'overwrite', true, 'Capa 1'],
    ]);
  });

  it('creates the missing layer of a place, asking first if it was deleted there', () => {
    const { role, mapId, two, three, on } = setup();
    const cellar = addLayer(role, mapId, 'Sótano');
    const jail = addPlace(role, mapId, cellar.id, { name: 'Celda', color: '#000000', shape: square(0) });
    const target = { mapId, layerId: cellar.id, placeId: jail.id };
    expect(brief(planApply(role, target))).toEqual([
      [two, 'layer', 'add', false, 'Sótano'],
      [two, 'place', 'add', false, 'Celda'],
      [three, 'layer', 'add', false, 'Sótano'],
      [three, 'place', 'add', false, 'Celda'],
    ]);
    applyChanges(role, target, planApply(role, target));
    on(two, () => deleteLayer(role, mapId, cellar.id));
    expect(brief(planApply(role, target))[0]).toEqual([two, 'layer', 'restore', true, 'Sótano']);
  });
});

describe('applyChanges', () => {
  it('writes only the changes it is given, never moving characters, as one undo step', () => {
    const { role, mapId, layerId, place, two, three, on, places } = setup();
    const ana = addCharacter(role, { name: 'Ana' }).id;
    on(two, () => {
      placeCharacter(role, ana, { mapId, layerId, x: 500, y: 500 });
      updatePlace(role, mapId, layerId, place.id, { name: 'Pozo seco' });
    });
    addPlace(role, mapId, layerId, { name: 'Puente', color: '#000000', shape: square(200) });
    const spots = role.scenes[1].spots;
    const before = role.scenes.map((s) => s.maps);
    const journal = createJournal();
    recordInto(journal, () => applyChanges(role, { mapId }, planApply(role, { mapId }).filter((c) => !c.ask)));
    expect(places(two).map((p) => p.name)).toEqual(['Pozo seco', 'Puente']);
    expect(places(three).map((p) => p.name)).toEqual(['Pozo', 'Puente']);
    expect(role.scenes[1].spots).toBe(spots);
    revert(role, journal.entries);
    expect(role.scenes.map((s) => s.maps)).toEqual(before);
  });

  it('removing a layer there leaves those on it unplaced, and the change says how many', () => {
    const { role, mapId, layerId, two, on } = setup();
    const ana = addCharacter(role, { name: 'Ana' }).id;
    const attic = on(two, () => {
      const layer = addLayer(role, mapId, 'Desván');
      placeCharacter(role, ana, { mapId, layerId: layer.id, x: 0, y: 0 });
      return layer;
    });
    const plan = planApply(role, { mapId });
    expect(plan).toEqual([{ sceneId: two, element: 'layer', id: attic.id, layerId: attic.id, name: 'Desván', kind: 'delete', ask: true, placed: 1 }]);
    applyChanges(role, { mapId }, plan);
    expect(role.scenes[1].spots).toEqual({});
    expect(role.scenes[1].maps[mapId].layers.map((l) => l.id)).toEqual([layerId]);
    expect(role.scenes[1].maps[mapId].deleted).toContain(attic.id);
  });

  it('recovers a deleted place and forgets the deletion', () => {
    const { role, mapId, layerId, place, two, on, places } = setup();
    on(two, () => removePlace(role, mapId, layerId, place.id));
    applyChanges(role, { mapId }, planApply(role, { mapId }));
    expect(places(two)).toEqual(places(role.sceneId));
    expect(role.scenes[1].maps[mapId].deleted).not.toContain(place.id);
  });

  it('never leaves a map without layers', () => {
    const { role, mapId, layerId, two, on } = setup();
    addLayer(role, mapId, 'Sótano');
    on(two, () => {
      addLayer(role, mapId, 'Otra');
    });
    deleteLayer(role, mapId, layerId);
    on(two, () => deleteLayer(role, mapId, layerId));
    const plan = planApply(role, { mapId });
    applyChanges(role, { mapId }, plan.filter((c) => c.kind === 'delete'));
    expect(currentScene(role).maps[mapId].layers).toHaveLength(1);
    expect(role.scenes[1].maps[mapId].layers.map((l) => l.name)).toEqual(['Otra']);
  });
});

describe('planPlaceDeletion', () => {
  it('deletes identical copies without asking and asks about changed ones', () => {
    const { role, mapId, layerId, place, two, three, on, places } = setup();
    on(three, () => updatePlace(role, mapId, layerId, place.id, { name: 'Pozo seco' }));
    const target = { mapId, layerId, placeId: place.id };
    const plan = planPlaceDeletion(role, target);
    expect(brief(plan)).toEqual([
      [two, 'place', 'delete', false, 'Pozo'],
      [three, 'place', 'delete', true, 'Pozo seco'],
    ]);
    removePlace(role, mapId, layerId, place.id);
    applyChanges(role, target, plan.slice(0, 1));
    expect(places(two)).toEqual([]);
    expect(places(three)).toHaveLength(1);
  });
});

describe('decide', () => {
  const change = (kind, sceneId, ask = true, extra = {}) => ({ sceneId, element: 'place', id: 'p', layerId: 'l', kind, ask, ...extra });
  const changes = [change('add', 1, false), change('overwrite', 2), change('delete', 3), change('overwrite', 4), change('delete', 5)];

  it('keeps what needs no question and what is accepted; "the rest" covers only its kind', async () => {
    const asked = [];
    const answer = (c) => {
      asked.push(c.sceneId);
      return c.kind === 'overwrite' ? { choice: 'yes', rest: true } : { choice: 'no', rest: false };
    };
    expect((await decide(changes, answer)).map((c) => c.sceneId)).toEqual([1, 2, 4]);
    expect(asked).toEqual([2, 3, 5]);
  });

  it('gives nothing when cancelled', async () => {
    expect(await decide(changes, () => ({ choice: 'cancel' }))).toBeNull();
  });

  it('does not ask about a place whose layer was not recovered', async () => {
    const asked = [];
    const both = [change('restore', 1, true, { element: 'layer', id: 'l' }), change('restore', 1)];
    await decide(both, (c) => {
      asked.push(c.element);
      return { choice: 'no' };
    });
    expect(asked).toEqual(['layer']);
  });
});

describe('decide, when characters would be left unplaced', () => {
  it('asks every time, even after "the rest" of that kind', async () => {
    const extra = { sceneId: 1, element: 'place', id: 'p', layerId: 'l', kind: 'delete', ask: true, placed: 0 };
    const occupied = { sceneId: 1, element: 'layer', id: 'm', layerId: 'm', kind: 'delete', ask: true, placed: 3 };
    const asked = [];
    const accepted = await decide([extra, occupied], (c) => {
      asked.push(c.id);
      return c.placed ? { choice: 'no' } : { choice: 'yes', rest: true };
    });
    expect(asked).toEqual(['p', 'm']);
    expect(accepted).toEqual([extra]);
  });
});

describe('what is hidden from players', () => {
  it('a mark alone is not a conflict, and an added or overwritten place takes it', () => {
    const role = createRole('R');
    const mapId = addMap(role, 'M').id;
    const layerId = contentOf(role, mapId).layers[0].id;
    const shape = { type: 'rect', x: 0, y: 0, w: 50, h: 50 };
    const place = addPlace(role, mapId, layerId, { name: 'Pozo', color: '#000000', shape });
    const first = role.sceneId;
    newScene(role);
    showScene(role, first);
    updatePlace(role, mapId, layerId, place.id, { secret: true });
    expect(planApply(role, { mapId })).toEqual([]);
    updatePlace(role, mapId, layerId, place.id, { name: 'Cripta' });
    const hidden = addPlace(role, mapId, layerId, { name: 'Nuevo', color: '#000000', shape, secret: true });
    applyChanges(role, { mapId }, planApply(role, { mapId }));
    const there = role.scenes[1].maps[mapId].layers[0].places;
    expect(there.map((p) => [p.id, p.secret])).toEqual([[place.id, true], [hidden.id, true]]);
  });
});

describe('drawings', () => {
  const wall = (x = 0) => ({ kind: 'stroke', color: '#000000', width: 4, points: [[x, 0], [x + 50, 0]] });
  const drawn = () => {
    const base = setup();
    const { role, mapId, layerId, on } = base;
    const draw = (sceneId, mark = wall()) => on(sceneId, () => addMark(role, mapId, layerId, mark));
    const drawing = (sceneId) => on(sceneId, () => drawingOf(role, mapId, layerId));
    const changes = (target = { mapId, layerId }) => brief(planApply(role, target));
    const apply = (target = { mapId, layerId }) => applyChanges(role, target, planApply(role, target));
    return { ...base, draw, drawing, changes, apply };
  };

  it('gives a scene without a drawing the one on screen, unasked', () => {
    const { one, two, three, draw, drawing, changes, apply } = drawn();
    draw(one);
    expect(changes()).toEqual([
      [two, 'drawing', 'add', false, 'Capa 1'],
      [three, 'drawing', 'add', false, 'Capa 1'],
    ]);
    apply();
    expect(drawing(two).marks).toHaveLength(1);
    expect(drawing(three).marks).toHaveLength(1);
    expect(changes()).toEqual([]);
  });

  it('asks once about a different drawing, and about a cleared one', () => {
    const { role, mapId, layerId, one, two, three, draw, on, changes } = drawn();
    draw(one);
    draw(two, wall(500));
    draw(two, wall(900));
    const id = draw(three);
    on(three, () => removeMark(role, mapId, layerId, id));
    expect(changes()).toEqual([
      [two, 'drawing', 'overwrite', true, 'Capa 1'],
      [three, 'drawing', 'overwrite', true, 'Capa 1'],
    ]);
  });

  it('asks about a drawing only a later scene has, and removing it counts as cleared', () => {
    const { one, two, three, draw, drawing, changes, apply } = drawn();
    draw(two);
    expect(changes()).toEqual([[two, 'drawing', 'delete', true, 'Capa 1']]);
    apply();
    expect(drawing(two).marks).toEqual([]);
    expect(changes()).toEqual([]);
    draw(one);
    expect(changes()).toEqual([
      [two, 'drawing', 'overwrite', true, 'Capa 1'],
      [three, 'drawing', 'add', false, 'Capa 1'],
    ]);
  });

  it('sees no change between equal drawings made apart, nor between none and an empty one', () => {
    const { role, mapId, layerId, one, two, three, draw, on, changes } = drawn();
    draw(one);
    draw(two);
    draw(three);
    expect(changes()).toEqual([]);
    const empty = drawn();
    empty.on(empty.two, () => empty.draw(empty.two));
    empty.on(empty.two, () => removeMark(empty.role, empty.mapId, empty.layerId, drawingOf(empty.role, empty.mapId, empty.layerId).marks[0].id));
    expect(empty.changes()).toEqual([]);
    on(two, () => setFill(role, mapId, layerId, '#00ff00'));
    expect(changes()).toEqual([[two, 'drawing', 'overwrite', true, 'Capa 1']]);
  });

  it('leaves drawings alone when one place is applied', () => {
    const { mapId, layerId, place, one, draw, changes } = drawn();
    draw(one);
    expect(changes({ mapId, layerId, placeId: place.id })).toEqual([]);
  });

  it('brings the drawing along with a layer the scene lacks', () => {
    const { role, mapId, two, on, apply } = drawn();
    const upper = addLayer(role, mapId, 'Muros');
    addMark(role, mapId, upper.id, wall());
    apply({ mapId });
    expect(on(two, () => drawingOf(role, mapId, upper.id)).marks).toHaveLength(1);
  });

  it('is one undo step, and scenes that shared a content still share it', () => {
    const { role, mapId, one, two, three, draw, drawing, apply } = drawn();
    draw(one);
    const content = (id) => role.scenes.find((s) => s.id === id).maps[mapId];
    const shared = content(two) === content(three);
    const journal = createJournal();
    recordInto(journal, () => apply());
    expect(content(two) === content(three)).toBe(shared);
    revert(role, journal.entries);
    expect(drawing(two)).toBeNull();
    expect(drawing(three)).toBeNull();
  });

  it('keeps "do the same with the rest" about places away from drawings', async () => {
    const changes = [
      { sceneId: 'a', element: 'place', layerId: 'l', kind: 'delete', ask: true, placed: 0 },
      { sceneId: 'a', element: 'drawing', layerId: 'l', kind: 'delete', ask: true, placed: 0 },
      { sceneId: 'b', element: 'drawing', layerId: 'l', kind: 'delete', ask: true, placed: 0 },
    ];
    const asked = [];
    const accepted = await decide(changes, (change) => {
      asked.push(`${change.sceneId} ${change.element}`);
      return { choice: change.element === 'place' ? 'yes' : 'no', rest: true };
    });
    expect(asked).toEqual(['a place', 'a drawing']);
    expect(accepted).toEqual([changes[0]]);
  });
});

// What counts as a change, and where a change lands: found by breaking the code on purpose.
describe('planApply and applyChanges, finer points', () => {
  const stroke = (color = '#000000') => ({ kind: 'stroke', color, width: 4, points: [[0, 0], [50, 0]] });
  // The three scenes, all with the same drawing of one line.
  function drawnEverywhere() {
    const s = setup();
    addMark(s.role, s.mapId, s.layerId, stroke());
    applyChanges(s.role, { mapId: s.mapId }, planApply(s.role, { mapId: s.mapId }));
    s.mark = () => drawingOf(s.role, s.mapId, s.layerId).marks[0];
    s.kinds = () => planApply(s.role, { mapId: s.mapId }).map((c) => `${c.element}:${c.kind}`);
    return s;
  }

  it('sees a place that only moved', () => {
    const s = setup();
    applyChanges(s.role, { mapId: s.mapId }, planApply(s.role, { mapId: s.mapId }));
    updatePlace(s.role, s.mapId, s.layerId, s.place.id, { shape: square(500) });
    expect(planApply(s.role, { mapId: s.mapId }).map((c) => c.kind)).toEqual(['overwrite', 'overwrite']);
  });

  it('sees a mark that moved, and nothing once it is back', () => {
    const s = drawnEverywhere();
    const move = (dx, dy) => moveMark(s.role, s.mapId, s.layerId, s.mark().id, dx, dy);
    for (const [dx, dy] of [[7, 0], [0, 7]]) {
      move(dx, dy);
      expect(s.kinds()).toEqual(['drawing:overwrite', 'drawing:overwrite']);
      move(-dx, -dy);
      expect(s.kinds()).toEqual([]);
    }
  });

  it('sees another color, a shape in place of a line and another shape; an equal mark is no change', () => {
    const s = drawnEverywhere();
    const swap = (mark) => {
      removeMark(s.role, s.mapId, s.layerId, s.mark().id);
      addMark(s.role, s.mapId, s.layerId, mark);
    };
    const rect = (w) => ({ kind: 'shape', color: '#000000', width: 4, filled: false, shape: { type: 'rect', x: 0, y: 0, w, h: 9 } });
    swap(stroke());
    expect(s.kinds()).toEqual([]);
    for (const other of [stroke('#ff0000'), rect(9)]) {
      swap(other);
      expect(s.kinds()).toEqual(['drawing:overwrite', 'drawing:overwrite']);
    }
    applyChanges(s.role, { mapId: s.mapId }, planApply(s.role, { mapId: s.mapId }));
    swap(rect(20));
    expect(s.kinds()).toEqual(['drawing:overwrite', 'drawing:overwrite']);
  });

  it('brings a deleted layer back between its neighbours', () => {
    const s = setup();
    addLayer(s.role, s.mapId, 'Media');
    addLayer(s.role, s.mapId, 'Alta');
    applyChanges(s.role, { mapId: s.mapId }, planApply(s.role, { mapId: s.mapId }));
    const middle = contentOf(s.role, s.mapId).layers[1].id;
    s.on(s.two, () => deleteLayer(s.role, s.mapId, middle));
    applyChanges(s.role, { mapId: s.mapId }, planApply(s.role, { mapId: s.mapId }));
    const names = s.on(s.two, () => contentOf(s.role, s.mapId).layers.map((l) => l.name));
    expect(names).toEqual(contentOf(s.role, s.mapId).layers.map((l) => l.name));
  });

  it('renames only the layer that was renamed', () => {
    const s = setup();
    addLayer(s.role, s.mapId, 'Alta');
    applyChanges(s.role, { mapId: s.mapId }, planApply(s.role, { mapId: s.mapId }));
    renameLayer(s.role, s.mapId, s.layerId, 'Sótano');
    applyChanges(s.role, { mapId: s.mapId }, planApply(s.role, { mapId: s.mapId }));
    expect(s.on(s.two, () => contentOf(s.role, s.mapId).layers.map((l) => l.name))).toEqual(['Sótano', 'Alta']);
  });

  it('unplaces only the characters of a layer it removes', () => {
    const s = setup();
    const ana = addCharacter(s.role, { name: 'Ana', color: '#111111' }).id;
    const top = addLayer(s.role, s.mapId, 'Alta').id;
    applyChanges(s.role, { mapId: s.mapId }, planApply(s.role, { mapId: s.mapId }));
    const extra = s.on(s.two, () => addLayer(s.role, s.mapId, 'Sobrante').id);
    s.on(s.two, () => placeCharacter(s.role, ana, { mapId: s.mapId, layerId: top, x: 1, y: 1 }));
    applyChanges(s.role, { mapId: s.mapId }, planApply(s.role, { mapId: s.mapId }));
    s.on(s.two, () => {
      expect(contentOf(s.role, s.mapId).layers.map((l) => l.id)).not.toContain(extra);
      expect(s.role.spots[ana]).toBeDefined();
    });
  });

  it('keeps "the rest" apart from drawings, and still asks about the places of a layer whose rename was refused', async () => {
    const change = (element, kind, id) => ({ sceneId: 1, element, id, layerId: 'l', kind, ask: true, placed: 0 });
    const run = async (changes, rest) => {
      const asked = [];
      await decide(changes, async (c) => {
        asked.push(c.element);
        return { choice: 'no', rest };
      });
      return asked;
    };
    expect(await run([change('place', 'overwrite', 'a'), change('drawing', 'overwrite', 'l'), change('layer', 'overwrite', 'l')], true)).toEqual(['place', 'drawing']);
    expect(await run([change('layer', 'overwrite', 'l'), change('place', 'delete', 'b')], false)).toEqual(['layer', 'place']);
  });
});
