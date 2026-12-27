// Marks drawn on a layer: adding, erasing, moving, picking and their limits.
import { describe, it, expect } from 'vitest';
import { createRole } from '../src/model/role.js';
import { newScene, showScene } from '../src/model/timeline.js';
import { addMap, contentOf } from '../src/model/maps.js';
import { createStore } from '../src/model/store.js';
import { drawingOf, addMark, eraseMarks, moveMark, removeMark, setFill, hitMark, markBounds, drawingBounds, isMark, setTextMeasure, markFrom } from '../src/model/drawing.js';

const line = (points, extra) => ({ kind: 'stroke', color: '#808080', width: 8, points, ...extra });
const box = (x, y, w, h, filled = false) => ({ kind: 'shape', color: '#808080', width: 4, filled, shape: { type: 'rect', x, y, w, h } });

function setup() {
  const store = createStore();
  let mapId;
  store.commit((r) => (mapId = addMap(r, 'M').id));
  const layerId = contentOf(store.activeRole(), mapId).layers[0].id;
  const run = (fn) => store.commit((r) => fn(r, mapId, layerId), { ifChanged: true });
  const marks = () => drawingOf(store.activeRole(), mapId, layerId)?.marks;
  // A store with no history of its own, to count undo steps.
  const fresh = () => createStore({ roles: [store.activeRole()], activeId: store.activeRole().id });
  return { store, mapId, layerId, run, marks, fresh };
}

describe('a very large drawing', () => {
  it('has its box measured without passing one argument per mark', () => {
    const marks = Array.from({ length: 200000 }, (_, i) => box(i, -i, 10, 10));
    expect(drawingBounds({ marks })).toEqual({ x: -2, y: -200001, w: 200013, h: 200013 });
  });
});

describe('marks of a layer', () => {
  it('adds a mark and undoes it', () => {
    const { store, mapId, layerId, run, marks } = setup();
    expect(drawingOf(store.activeRole(), mapId, layerId)).toBeNull();
    run((r, m, l) => addMark(r, m, l, line([[0, 0], [100, 0]])));
    expect(marks()).toHaveLength(1);
    store.undo();
    expect(drawingOf(store.activeRole(), mapId, layerId)).toBeNull();
  });

  it('keeps a stroke of one point, the dot of a press that does not move', () => {
    const { run, marks } = setup();
    run((r, m, l) => addMark(r, m, l, line([[5, 5]])));
    expect(marks()[0].points).toEqual([[5, 5]]);
  });

  it('records nothing when the eraser passes over nothing, also inside an empty outline', () => {
    const s = setup();
    s.run((r, m, l) => addMark(r, m, l, box(0, 0, 200, 200)));
    const before = s.marks();
    const quiet = s.fresh();
    quiet.commit((r) => eraseMarks(r, s.mapId, s.layerId, { r: 10, points: [[500, 500], [600, 500]] }), { ifChanged: true });
    quiet.commit((r) => eraseMarks(r, s.mapId, s.layerId, { r: 10, points: [[100, 100]] }), { ifChanged: true });
    expect(quiet.canUndo()).toBe(false);
    expect(s.marks()).toBe(before);
  });

  it('gives a gap only to the marks the eraser touches, with the part of its path near each', () => {
    const { run, marks } = setup();
    run((r, m, l) => addMark(r, m, l, line([[0, 0], [100, 0]])));
    run((r, m, l) => addMark(r, m, l, line([[0, 500], [100, 500]])));
    const untouched = marks()[1];
    run((r, m, l) => eraseMarks(r, m, l, { r: 10, points: [[50, -50], [50, 0], [50, 50], [50, 200], [300, 200]] }));
    expect(marks()[1]).toBe(untouched);
    const [gap] = marks()[0].gaps;
    expect(gap.r).toBe(10);
    expect(gap.points).not.toContainEqual([300, 200]);
    expect(hitMark(marks(), [50, 0], 2)).toBeNull();
    expect(hitMark(marks(), [10, 0], 2)).toBe(marks()[0].id);
  });

  it('does not erase what is drawn afterwards', () => {
    const { run, marks } = setup();
    run((r, m, l) => addMark(r, m, l, line([[0, 0], [100, 0]])));
    run((r, m, l) => eraseMarks(r, m, l, { r: 10, points: [[50, 0]] }));
    run((r, m, l) => addMark(r, m, l, line([[50, -20], [50, 20]])));
    expect(marks()[1].gaps).toBeUndefined();
    expect(hitMark(marks(), [50, 0], 2)).toBe(marks()[1].id);
  });

  it('moves a mark with its gaps', () => {
    const { run, marks } = setup();
    run((r, m, l) => addMark(r, m, l, line([[0, 0], [100, 0]])));
    run((r, m, l) => eraseMarks(r, m, l, { r: 10, points: [[50, 0]] }));
    const old = marks()[0];
    run((r, m, l) => moveMark(r, m, l, old.id, 0, 300));
    const moved = marks()[0];
    expect(moved.id).not.toBe(old.id);
    expect(moved.gaps).toBe(old.gaps);
    expect(hitMark(marks(), [50, 300], 2)).toBeNull();
    expect(hitMark(marks(), [10, 300], 2)).toBe(moved.id);
    expect(markBounds(moved)).toEqual({ x: -4, y: 296, w: 108, h: 8 });
  });

  it('leaves an empty list, not no drawing, when the last mark is removed', () => {
    const { run, marks } = setup();
    run((r, m, l) => addMark(r, m, l, line([[0, 0]])));
    run((r, m, l) => removeMark(r, m, l, marks()[0].id));
    expect(marks()).toEqual([]);
  });

  it('keeps a background color with no marks, and no step when it does not change', () => {
    const s = setup();
    const quiet = s.fresh();
    quiet.commit((r) => setFill(r, s.mapId, s.layerId, null), { ifChanged: true });
    expect(quiet.canUndo()).toBe(false);
    s.run((r, m, l) => setFill(r, m, l, '#0A0'));
    expect(drawingOf(s.store.activeRole(), s.mapId, s.layerId)).toMatchObject({ fill: '#00aa00', marks: [] });
    const again = s.fresh();
    again.commit((r) => setFill(r, s.mapId, s.layerId, '#00aa00'), { ifChanged: true });
    expect(again.canUndo()).toBe(false);
  });

  it('picks the topmost mark, filled shapes by their inside and outlines by their line', () => {
    const { run, marks } = setup();
    run((r, m, l) => addMark(r, m, l, box(0, 0, 100, 100, true)));
    run((r, m, l) => addMark(r, m, l, box(20, 20, 60, 60)));
    run((r, m, l) => addMark(r, m, l, { kind: 'text', color: '#000000', size: 20, x: 200, y: 50, text: 'Hola' }));
    expect(hitMark(marks(), [50, 50], 2)).toBe(marks()[0].id);
    expect(hitMark(marks(), [20, 50], 2)).toBe(marks()[1].id);
    expect(hitMark(marks(), [220, 55], 2)).toBe(marks()[2].id);
    expect(hitMark(marks(), [500, 500], 2)).toBeNull();
    expect(drawingBounds({ marks: marks() })).toEqual({ x: -2, y: -2, w: 250, h: 104 });
    expect(drawingBounds({ marks: [] })).toBeNull();
  });

  it('moving says which mark it is now, so a selection can follow it', () => {
    const { run, marks } = setup();
    let id;
    run((r, m, l) => (id = addMark(r, m, l, { kind: 'stroke', color: '#000000', width: 4, points: [[0, 0], [9, 9]] })));
    let moved;
    run((r, m, l) => (moved = moveMark(r, m, l, id, 5, 0)));
    expect(moved).toBe(marks()[0].id);
    expect(moved).not.toBe(id);
    run((r, m, l) => expect(moveMark(r, m, l, moved, 0, 0)).toBe(moved));
  });

  it('reaches the whole of a text when its real width can be measured', () => {
    const { run, marks } = setup();
    const reset = setTextMeasure((text, size) => text.length * size);
    try {
      run((r, m, l) => addMark(r, m, l, { kind: 'text', color: '#000000', size: 40, x: 0, y: 0, text: 'WWWWWWWWWW' }));
      expect(markBounds(marks()[0]).w).toBe(400);
      expect(hitMark(marks(), [390, 0], 2)).toBe(marks()[0].id);
      run((r, m, l) => eraseMarks(r, m, l, { r: 10, points: [[390, 0]] }));
      expect(marks()[0].gaps).toHaveLength(1);
    } finally {
      reset();
    }
  });

  it('belongs to the scene: editing one leaves the drawing of the others', () => {
    const role = createRole('R');
    const mapId = addMap(role, 'M').id;
    const layerId = contentOf(role, mapId).layers[0].id;
    addMark(role, mapId, layerId, line([[0, 0]]));
    const first = role.sceneId;
    const drawing = drawingOf(role, mapId, layerId);
    newScene(role);
    expect(drawingOf(role, mapId, layerId)).toBe(drawing);
    addMark(role, mapId, layerId, line([[9, 9]]));
    showScene(role, first);
    expect(drawingOf(role, mapId, layerId)).toBe(drawing);
    expect(drawing.marks).toHaveLength(1);
  });

  it('refuses marks that are not valid', () => {
    const { run } = setup();
    const bad = [
      { kind: 'star', color: '#000000' },
      line([[0, 0]], { color: 'red' }),
      line([[0, 0]], { width: 0 }),
      line([[1e12, 0]]),
      line([]),
      box(0, 0, 0, 10),
      { kind: 'text', color: '#000000', size: 20, x: 0, y: 0, text: '   ' },
      { kind: 'text', color: '#000000', size: 20, x: 0, y: 0, text: 'a'.repeat(201) },
    ];
    for (const mark of bad) expect(() => run((r, m, l) => addMark(r, m, l, mark))).toThrow();
    expect(isMark(line([[0, 0]]))).toBe(true);
  });
});

describe('what a tool makes', () => {
  const style = { color: '#112233', width: 8, filled: true };
  const made = (tool, points) => markFrom(tool, points, style);

  it('a brush keeps its path, a line only its ends', () => {
    const points = [[0, 0], [10, 40], [90, 5]];
    expect(made('brush', points)).toEqual({ kind: 'stroke', color: '#112233', width: 8, points });
    expect(made('line', points).points).toEqual([[0, 0], [90, 5]]);
    expect(made('brush', [[3, 3]]).points).toEqual([[3, 3]]);
  });

  it('a rectangle from two corners, a circle from its centre, a polygon from its points', () => {
    expect(made('rect', [[90, 80], [10, 20]])).toMatchObject({ kind: 'shape', filled: true, shape: { type: 'rect', x: 10, y: 20, w: 80, h: 60 } });
    expect(made('circle', [[10, 10], [13, 14]]).shape).toEqual({ type: 'circle', x: 10, y: 10, r: 5 });
    expect(made('polygon', [[0, 0], [50, 0], [50, 50]]).shape).toEqual({ type: 'polygon', points: [[0, 0], [50, 0], [50, 50]] });
  });

  it('nothing from a shape or a line too small to see', () => {
    for (const [tool, points] of [['line', [[5, 5], [5, 5]]], ['rect', [[5, 5], [5, 40]]], ['circle', [[5, 5]]], ['polygon', [[0, 0], [9, 9]]]]) {
      expect(made(tool, points)).toBeNull();
    }
  });
});

describe('picking a moved mark', () => {
  it('follows it in both directions', () => {
    const moved = { id: 'a', kind: 'stroke', color: '#000000', width: 4, points: [[0, 0], [100, 0]], dx: 30, dy: 200 };
    expect(hitMark([moved], [80, 200], 2)).toBe('a');
    expect(hitMark([moved], [80, 0], 2)).toBeNull();
  });
});

describe('findings of the final review', () => {
  const erase = (run, r, points) => run((role, m, l) => eraseMarks(role, m, l, { r, points }));
  const draw = (run, mark) => run((role, m, l) => addMark(role, m, l, mark));
  const wall = line([[0, 0], [1000, 0]]);

  it('keeps a brush stroke longer than the limit, thinned', () => {
    const { run, marks } = setup();
    draw(run, line(Array.from({ length: 5000 }, (_, i) => [i, i % 7])));
    expect(marks()[0].points.length).toBeLessThanOrEqual(2000);
    expect(marks()[0].points.at(-1)).toEqual([4999, 4999 % 7]);
    expect(() => draw(run, line([]))).toThrow('El trazo no es válido.');
    expect(() => draw(run, line(null))).toThrow('El trazo no es válido.');
  });

  it('erases ink at the rim of the eraser when its centre is on a part already erased', () => {
    for (const [first, second, at] of [[60, 60, 555], [10, 60, 500]]) {
      const { run, marks } = setup();
      draw(run, wall);
      erase(run, first, [[500, 0]]);
      erase(run, second, [[at, 0]]);
      expect(marks()[0].gaps).toHaveLength(2);
      expect(hitMark(marks(), [at + second - 5, 0], 1)).toBeNull();
    }
  });

  it('still makes no step when the whole eraser is inside an earlier gap', () => {
    const { run, marks } = setup();
    draw(run, wall);
    erase(run, 60, [[500, 0]]);
    const before = marks();
    erase(run, 20, [[520, 0]]);
    erase(run, 60, [[500, 0]]);
    expect(marks()).toBe(before);
  });

  it('picks and erases the middle of a filled shape that crosses itself', () => {
    const { run, marks } = setup();
    const star = [0, 2, 4, 1, 3].map((i) => [Math.round(100 * Math.sin((i * 2 * Math.PI) / 5)), Math.round(-100 * Math.cos((i * 2 * Math.PI) / 5))]);
    draw(run, { kind: 'shape', color: '#000000', width: 2, filled: true, shape: { type: 'polygon', points: star } });
    expect(hitMark(marks(), [0, 0], 1)).toBe(marks()[0].id);
    erase(run, 10, [[0, 0]]);
    expect(marks()[0].gaps).toHaveLength(1);
  });

  it('never stores an eraser path a file could not hold', () => {
    const { run, marks } = setup();
    draw(run, line([[999990, 0], [999990, 100]]));
    erase(run, 30, [[999990, 50], [1000050, 50]]);
    expect(marks()[0].gaps).toHaveLength(1);
    expect(isMark(marks()[0])).toBe(true);
  });
});

// Where exactly the ink is, away from the origin and with offsets: found by breaking the code on purpose.
describe('geometry of the marks', () => {
  const ring = { kind: 'shape', color: '#808080', width: 4, filled: false, shape: { type: 'circle', x: 100, y: 200, r: 50 } };
  const marked = (mark) => {
    const s = setup();
    s.run((r, m, l) => addMark(r, m, l, mark));
    return s;
  };
  const touched = (marks, at) => hitMark(marks, at, 2) !== null;
  const rubbed = (mark, points, r = 5) => {
    const s = marked(mark);
    s.run((role, m, l) => eraseMarks(role, m, l, { r, points }));
    return Boolean(s.marks()[0].gaps);
  };

  it('refuses a gap with a bad size or path, gaps that are no list, and an offset out of range', () => {
    const good = { ...line([[0, 0], [10, 0]]), gaps: [{ r: 5, points: [[0, 0]] }] };
    expect(isMark(good)).toBe(true);
    for (const bad of [{ gaps: [{ r: 5, points: [] }] }, { gaps: [{ r: -1, points: [[0, 0]] }] }, { gaps: {} }, { dx: 1e9 }, { dy: 1e9 }]) {
      expect(isMark({ ...good, ...bad }), JSON.stringify(bad)).toBe(false);
    }
  });

  it('keeps an offset that has only one side', () => {
    expect(marked({ ...line([[0, 0], [10, 0]]), dx: 5 }).marks()[0]).toMatchObject({ dx: 5, dy: 0 });
  });

  it('adds one move to the previous one, and frames the mark where it ends up', () => {
    const s = marked(line([[100, 100], [200, 100]]));
    for (let i = 0; i < 2; i++) s.run((r, m, l) => moveMark(r, m, l, s.marks()[0].id, 10, 20));
    expect(s.marks()[0]).toMatchObject({ dx: 20, dy: 40 });
    expect(markBounds(s.marks()[0])).toEqual({ x: 116, y: 136, w: 108, h: 8 });
  });

  it('picks a ring on its line only', () => {
    const marks = marked(ring).marks();
    for (const at of [[150, 200], [50, 200], [100, 250], [100, 150], [135.4, 235.4], [64.6, 164.6]]) expect(touched(marks, at), String(at)).toBe(true);
    for (const at of [[100, 200], [120, 220], [160, 200], [145, 245]]) expect(touched(marks, at), String(at)).toBe(false);
  });

  it('picks a rectangle on each of its four sides only', () => {
    const marks = marked(box(100, 200, 80, 40)).marks();
    for (const at of [[140, 200], [180, 220], [140, 240], [100, 220]]) expect(touched(marks, at), String(at)).toBe(true);
    for (const at of [[140, 220], [190, 220], [140, 250]]) expect(touched(marks, at), String(at)).toBe(false);
  });

  it('rubs ink the eraser only grazes, from above or below', () => {
    const wall = line([[100, 300], [200, 300]]);
    for (const y of [292, 308]) expect(rubbed(wall, [[130, y], [170, y]]), `y ${y}`).toBe(true);
    for (const y of [285, 315]) expect(rubbed(wall, [[130, y], [170, y]]), `y ${y}`).toBe(false);
  });

  it('rubs ink met halfway along a long pass, on either side of the origin', () => {
    const dot = (x, y) => line([[x, y], [x + 1, y]]);
    expect(rubbed(dot(0, 0), [[-300, 0], [300, 0]])).toBe(true);
    expect(rubbed(dot(0, 0), [[0, -300], [0, 300]])).toBe(true);
    expect(rubbed(dot(400, 500), [[100, 200], [700, 800]])).toBe(true);
    expect(rubbed(dot(400, 500), [[100, 800], [700, 200]])).toBe(true);
  });

  it('rubs a moved mark where it is now, not where it was', () => {
    const moved = { ...line([[100, 100], [200, 100]]), dx: 300, dy: 200 };
    expect(rubbed(moved, [[450, 300]])).toBe(true);
    expect(rubbed(moved, [[150, 100]])).toBe(false);
  });

  it('takes a level or an upright drag as a line', () => {
    const style = { color: '#808080', width: 8, filled: false };
    expect(markFrom('line', [[0, 5], [10, 5]], style)).not.toBeNull();
    expect(markFrom('line', [[5, 0], [5, 10]], style)).not.toBeNull();
    expect(markFrom('line', [[5, 5], [5, 5]], style)).toBeNull();
  });
});
