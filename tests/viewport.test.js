import { describe, it, expect } from 'vitest';
import { visibleRange } from '../src/map/viewport.js';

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
