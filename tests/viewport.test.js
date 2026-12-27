// Zoom, pan and fit of the maps, and the part of the matrix that is drawn.
import { describe, it, expect } from 'vitest';
import { visibleRange, zoomAt, panBy, fitView, centerOn } from '../src/map/viewport.js';

describe('visibleRange', () => {
  it('at scroll 0 covers the viewport plus overscan', () => {
    // 600 / 32 = 18.75 -> 19 cells, plus 3 overscan
    expect(visibleRange(0, 600, 32, 300)).toEqual([0, 22]);
  });
  it('adds overscan on both sides when scrolled', () => {
    expect(visibleRange(320, 320, 32, 300)).toEqual([7, 23]);
  });
  it('clamps to [0, total]', () => {
    expect(visibleRange(0, 600, 32, 5)).toEqual([0, 5]);
    const [start, end] = visibleRange(99999, 600, 32, 300);
    expect(end).toBe(300);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(start).toBeLessThanOrEqual(end);
  });
  it('returns [0, 0] for an empty list', () => {
    expect(visibleRange(0, 600, 32, 0)).toEqual([0, 0]);
  });
  it('returns far fewer than total entries for 300 columns', () => {
    for (const scroll of [0, 1000, 4800, 9000]) {
      const [start, end] = visibleRange(scroll, 600, 32, 300);
      expect(end - start).toBeLessThan(40);
    }
  });
});

// screen = world * scale + (view.x, view.y)
const toScreen = (view, [x, y]) => [x * view.scale + view.x, y * view.scale + view.y];
const toWorld = (view, [x, y]) => [(x - view.x) / view.scale, (y - view.y) / view.scale];

describe('zoomAt', () => {
  const view = { x: 40, y: -20, scale: 2 };
  const cursor = [300, 200];

  it('keeps the world point under the cursor fixed', () => {
    for (const factor of [1.25, 0.8]) {
      const next = zoomAt(view, cursor, factor);
      expect(next.scale).toBeCloseTo(2 * factor);
      const [sx, sy] = toScreen(next, toWorld(view, cursor));
      expect(sx).toBeCloseTo(300);
      expect(sy).toBeCloseTo(200);
    }
  });
  it('clamps the scale to 0.02..8 and still keeps the cursor point fixed', () => {
    for (const [factor, scale] of [[1000, 8], [0.0001, 0.02]]) {
      const next = zoomAt(view, cursor, factor);
      expect(next.scale).toBe(scale);
      const [sx, sy] = toScreen(next, toWorld(view, cursor));
      expect(sx).toBeCloseTo(300);
      expect(sy).toBeCloseTo(200);
    }
  });
  it('does not mutate the input view', () => {
    const input = Object.freeze({ x: 1, y: 2, scale: 1 });
    expect(zoomAt(input, cursor, 2)).not.toBe(input);
  });
});

describe('panBy', () => {
  it('shifts the view by screen pixels without changing scale or input', () => {
    const input = Object.freeze({ x: 10, y: 20, scale: 3 });
    expect(panBy(input, 5, -7)).toEqual({ x: 15, y: 13, scale: 3 });
  });
});

describe('fitView', () => {
  const size = [800, 600];

  it('centers the origin at scale 1 for empty positions', () => {
    expect(fitView({}, size)).toEqual({ x: 400, y: 300, scale: 1 });
  });
  it('centers a single node', () => {
    const view = fitView({ a: [100, -50] }, size);
    expect(toScreen(view, [100, -50])).toEqual([400, 300]);
    expect(Number.isFinite(view.scale)).toBe(true);
  });
  it('fits several nodes inside the size minus the margin, centered', () => {
    const positions = { a: [-1000, -100], b: [1000, 300], c: [0, 0] };
    const view = fitView(positions, size, 50);
    for (const point of Object.values(positions)) {
      const [sx, sy] = toScreen(view, point);
      expect(sx).toBeGreaterThanOrEqual(50 - 1e-9);
      expect(sx).toBeLessThanOrEqual(750 + 1e-9);
      expect(sy).toBeGreaterThanOrEqual(50 - 1e-9);
      expect(sy).toBeLessThanOrEqual(550 + 1e-9);
    }
    expect(view.scale).toBeCloseTo(0.35);
    expect(toScreen(view, [0, 100])).toEqual([400, 300]);
  });
  it('clamps the scale to 0.02..8', () => {
    expect(fitView({ a: [0, 0], b: [1, 1] }, size).scale).toBe(8);
    expect(fitView({ a: [0, 0], b: [1e6, 0] }, size).scale).toBe(0.02);
  });
  it('gives finite values for zero or negative size', () => {
    const layouts = [{}, { a: [5, 5] }, { a: [0, 0], b: [10, 10] }];
    for (const bad of [[0, 0], [-100, -100]]) {
      for (const positions of layouts) {
        const view = fitView(positions, bad);
        expect(Object.values(view).every(Number.isFinite)).toBe(true);
        expect(view.scale).toBeGreaterThanOrEqual(0.02);
      }
    }
  });
});

describe('centerOn', () => {
  const at = (view, [wx, wy]) => [wx * view.scale + view.x, wy * view.scale + view.y];

  it('puts the world point at the center and raises a small scale', () => {
    const view = centerOn({ x: 0, y: 0, scale: 0.1 }, [500, -200], [800, 600], 1);
    expect(view.scale).toBe(1);
    expect(at(view, [500, -200])).toEqual([400, 300]);
  });

  it('keeps a larger scale and stays within the zoom limits', () => {
    expect(centerOn({ x: 5, y: 5, scale: 3 }, [10, 10], [800, 600], 1).scale).toBe(3);
    expect(centerOn({ x: 0, y: 0, scale: 1 }, [0, 0], [800, 600], 20).scale).toBe(8);
  });
});
