// Shapes of places: inside, area, cells for characters and limits.
import { describe, it, expect } from 'vitest';
import { PIN_RADIUS, CELL, isValidShape, contains, area, bounds, placeAt, zoneCells, placeCells, moveShape, handles, resizeShape, parentOf } from '../src/map/geometry.js';
import { cpuTime } from './cpuTime.js';

const rect = { type: 'rect', x: 0, y: 0, w: 200, h: 100 };
const L = { type: 'polygon', points: [[0, 0], [200, 0], [200, 50], [50, 50], [50, 200], [0, 200]] };
const pin = { type: 'pin', x: 500, y: 500 };

describe('shapes', () => {
  it('knows what is inside', () => {
    expect(contains(L, [25, 150])).toBe(true);
    expect(contains(L, [150, 150])).toBe(false);
    expect(contains({ type: 'circle', x: 0, y: 0, r: 10 }, [6, 8])).toBe(true);
    expect(contains(pin, [500 + PIN_RADIUS, 500])).toBe(true);
    expect(contains(pin, [501 + PIN_RADIUS, 500])).toBe(false);
  });

  it('rejects degenerate and hostile shapes', () => {
    for (const shape of [
      { type: 'polygon', points: [[0, 0], [1, 1]] },
      { type: 'polygon', points: [[0, 0], [1, 1], [2, 2]] },
      { type: 'polygon', points: [[0, 0], [1, 0], [0, 'x']] },
      { type: 'rect', x: 0, y: 0, w: 0, h: 10 },
      { type: 'circle', x: NaN, y: 0, r: 5 },
      { type: 'rect', x: 0, y: 0, w: 1e9, h: 10 },
      { type: 'star', x: 0, y: 0 },
      null,
    ]) {
      expect(isValidShape(shape)).toBe(false);
    }
    for (const shape of [rect, L, pin, { type: 'circle', x: 0, y: 0, r: 5 }]) expect(isValidShape(shape)).toBe(true);
  });

  it('measures area and bounds', () => {
    expect(area(rect)).toBe(20000);
    expect(area(L)).toBe(17500);
    expect(area(pin)).toBe(0);
    expect(bounds(L)).toEqual({ x: 0, y: 0, w: 200, h: 200 });
  });

  it('picks the smallest place at a point', () => {
    const outer = { id: 'o', shape: rect };
    const inner = { id: 'i', shape: { type: 'rect', x: 10, y: 10, w: 20, h: 20 } };
    expect(placeAt([outer, inner], [15, 15]).id).toBe('i');
    expect(placeAt([inner, outer], [150, 50]).id).toBe('o');
    expect(placeAt([inner], [500, 500])).toBeNull();
  });
});

describe('zoneCells', () => {
  it('fills a zone row by row', () => {
    expect(CELL).toBe(50);
    expect(zoneCells(rect)).toHaveLength(8);
    expect(zoneCells(rect)[0]).toEqual([25, 25]);
    expect(zoneCells(rect)[1]).toEqual([75, 25]);
    expect(zoneCells(L).length).toBeGreaterThan(0);
    expect(zoneCells(L).every((p) => contains(L, p))).toBe(true);
    expect(zoneCells(pin)).toEqual([]);
  });

  it('stops at 10000 cells', () => {
    expect(zoneCells({ type: 'rect', x: 0, y: 0, w: 1e6, h: 1e6 })).toHaveLength(10000);
  });
});

describe('limits', () => {
  it('a thin shape across the whole map does not freeze the page', () => {
    const n = 1e6;
    const thin = { type: 'polygon', points: [[-n, -n], [n, n], [n, n - 1]] };
    expect(cpuTime(() => zoneCells(thin)).ms).toBeLessThan(1000);
  });

  it('keeps only the cells that belong to the place itself', () => {
    const outer = { id: 'o', shape: rect };
    const inner = { id: 'i', shape: { type: 'rect', x: 0, y: 0, w: 50, h: 50 } };
    expect(placeCells([outer, inner], outer)).toHaveLength(7);
    expect(placeCells([outer, inner], inner)).toEqual([[25, 25]]);
  });
});

describe('editing shapes', () => {
  it('moves every kind of shape', () => {
    expect(moveShape(rect, 5, -5)).toEqual({ type: 'rect', x: 5, y: -5, w: 200, h: 100 });
    expect(moveShape(pin, 1, 2)).toEqual({ type: 'pin', x: 501, y: 502 });
    expect(moveShape({ type: 'polygon', points: [[0, 0], [10, 0], [0, 10]] }, 1, 1).points).toEqual([[1, 1], [11, 1], [1, 11]]);
  });

  it('gives a handle per corner, vertex or radius', () => {
    expect(handles(rect)).toEqual([[0, 0], [200, 0], [200, 100], [0, 100]]);
    expect(handles({ type: 'circle', x: 1, y: 1, r: 5 })).toEqual([[6, 1]]);
    expect(handles(L)).toHaveLength(6);
    expect(handles(pin)).toEqual([]);
  });

  it('reshapes from a handle, keeping the shape when the result is not one', () => {
    expect(resizeShape(rect, 2, [50, 60])).toEqual({ type: 'rect', x: 0, y: 0, w: 50, h: 60 });
    expect(resizeShape(rect, 0, [300, 300])).toEqual({ type: 'rect', x: 200, y: 100, w: 100, h: 200 });
    expect(resizeShape({ type: 'circle', x: 0, y: 0, r: 5 }, 0, [3, 4])).toEqual({ type: 'circle', x: 0, y: 0, r: 5 });
    expect(resizeShape(L, 0, [-10, -10]).points[0]).toEqual([-10, -10]);
    expect(resizeShape(rect, 2, [0, 50])).toBe(rect);
  });

  it('refuses a polygon that is practically a line', () => {
    expect(isValidShape({ type: 'polygon', points: [[10.1, 20.7], [110.4, 120.99999], [11, 21.6]] })).toBe(false);
  });

  it('finds the place a place is inside', () => {
    const outer = { id: 'o', shape: { type: 'rect', x: 0, y: 0, w: 1000, h: 1000 } };
    const middle = { id: 'm', shape: rect };
    const dot = { id: 'd', shape: { type: 'pin', x: 10, y: 10 } };
    const all = [outer, middle, dot];
    expect(parentOf(all, dot).id).toBe('m');
    expect(parentOf(all, middle).id).toBe('o');
    expect(parentOf(all, outer)).toBeNull();
  });
});

describe('huge polygons', () => {
  it('have bounds, however many points a file brings', () => {
    const points = Array.from({ length: 200000 }, (_, i) => [i % 1000, Math.floor(i / 1000)]);
    expect(bounds({ type: 'polygon', points })).toEqual({ x: 0, y: 0, w: 999, h: 199 });
  });
});

describe('a point inside a slanted polygon away from the origin', () => {
  it('counts only what its sides enclose', () => {
    const triangle = { type: 'polygon', points: [[100, 100], [300, 100], [200, 300]] };
    for (const p of [[200, 200], [120, 110], [280, 110], [200, 290]]) expect(contains(triangle, p), String(p)).toBe(true);
    for (const p of [[120, 200], [280, 200], [200, 90], [200, 310], [90, 110], [310, 110]]) expect(contains(triangle, p), String(p)).toBe(false);
  });
});
