import { describe, it, expect } from 'vitest';
import { PIN_RADIUS, CELL, isValidShape, contains, area, bounds, placeAt, zoneCells, placeCells } from '../src/map/geometry.js';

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
    const start = performance.now();
    zoneCells(thin);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('keeps only the cells that belong to the place itself', () => {
    const outer = { id: 'o', shape: rect };
    const inner = { id: 'i', shape: { type: 'rect', x: 0, y: 0, w: 50, h: 50 } };
    expect(placeCells([outer, inner], outer)).toHaveLength(7);
    expect(placeCells([outer, inner], inner)).toEqual([[25, 25]]);
  });
});
