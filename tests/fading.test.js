// How much a relation line fades with its length and strength.
import { describe, expect, it } from 'vitest';
import { farness, lineOpacity, lineScale } from '../src/model/fading.js';
import { relationFade } from '../src/ui/map.js';

const line = (length, ab = 1, ba = 0, from = 'a') => ({ a: { id: from, x: 0, y: 0 }, b: { id: 'b', x: length, y: 0 }, ab: { v: ab, t: '' }, ba: { v: ba, t: '' } });
const scale = { near: 100, far: 500 };
const opacity = (edge, options) => lineOpacity(edge, scale, { amount: 0.9, byStrength: true, ...options });

// Everyone related, in towns of `size` people.
function towns(centres, size) {
  const people = centres.flatMap((c, t) => Array.from({ length: size }, (_, i) => ({ id: `${t}-${i}`, x: c + i * 10, y: 0, town: t })));
  return people.flatMap((a, i) => people.slice(i + 1).map((b) => ({ a, b, ab: { v: 3, t: '' }, ba: { v: 3, t: '' } })));
}

describe('lineOpacity', () => {
  it('never fades 10 or -10 where the strength counts, whichever way they go', () => {
    for (const [ab, ba] of [[10, 0], [-10, 0], [0, -10], [10, -10], [-10, 10]]) {
      expect(opacity(line(500, ab, ba))).toBe(1);
      expect(opacity(line(500, ab, ba), { byStrength: false })).toBe(0.1);
    }
  });

  it('is never higher for a weaker or a longer line, nor under 0.1', () => {
    for (let v = 0; v < 10; v++) {
      for (let length = 0; length < 2000; length += 50) {
        const at = opacity(line(length, v));
        expect(at).toBeLessThanOrEqual(opacity(line(length, -(v + 1))));
        expect(at).toBeGreaterThanOrEqual(opacity(line(length + 50, v)));
        expect(at).toBeGreaterThanOrEqual(0.1);
        expect(at).toBeLessThanOrEqual(1);
      }
    }
  });

  it('fades more the higher the amount', () => {
    expect([0.1, 0.5, 0.9].map((amount) => opacity(line(500), { amount, byStrength: false }))).toEqual([0.9, 0.5, 0.1]);
  });

  it('keeps the lines inside a town and fades those between towns', () => {
    const edges = towns([0, 5000], 5);
    const of = lineScale(edges);
    for (const e of edges) expect(lineOpacity(e, of, { amount: 0.7, byStrength: false })).toBe(e.a.town === e.b.town ? 1 : 0.3);
  });

  it('fades nothing when no line is longer than the others', () => {
    for (const edges of [[line(300)], [line(300), line(300), line(300)], [line(0), line(0)]]) {
      const of = lineScale(edges);
      for (const e of edges) expect(lineOpacity(e, of, { amount: 0.9, byStrength: false })).toBe(1);
    }
    expect(lineScale([])).toBe(null);
  });

  it('barely fades among similar lengths', () => {
    expect(farness(110, lineScale([line(100), line(105), line(110)]))).toBeCloseTo(0.1);
  });
});

describe('relationFade', () => {
  const edges = [line(100), line(500), line(500, 2, 0, 'c')];

  it('is null while it is off', () => {
    expect(relationFade(edges, { on: false, amount: 0.9 }, null)).toBe(null);
    expect(relationFade([], { on: true, amount: 0.9 }, null)).toBe(null);
  });

  it('leaves in full the lines that changed', () => {
    const fading = { on: true, amount: 0.9 };
    expect(edges.map(relationFade(edges, fading, null))).toEqual([1, 0.2, 0.3]);
    expect(edges.map(relationFade(edges, fading, new Map([['a|b', ['a', 'b']]])))).toEqual([1, 1, 0.3]);
  });

  it('keeps its scale while a character is dragged', () => {
    const dragged = [line(100), line(500), line(300)];
    const fading = { on: true, amount: 0.9 };
    relationFade(dragged, fading, null);
    dragged[2].b.x = 9000;
    expect(relationFade(dragged, fading, null)(dragged[1])).toBe(0.2);
  });
});
