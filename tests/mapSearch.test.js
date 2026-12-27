// Search on the relation map, and why a character cannot be located.
import { describe, it, expect } from 'vitest';
import { edgeMatches, nextMatchNode, locateStatus, splitEdges } from '../src/ui/map.js';

const node = (id) => ({ id });

describe('edgeMatches', () => {
  const edge = { a: node('a'), b: node('b') };

  it('is true when the relation matches in either direction', () => {
    expect(edgeMatches(edge, new Set(['a|b']))).toBe(true);
    expect(edgeMatches(edge, new Set(['b|a']))).toBe(true);
    expect(edgeMatches(edge, new Set(['a|c']))).toBe(false);
    expect(edgeMatches(edge, new Set())).toBe(false);
  });
});

describe('nextMatchNode', () => {
  const nodes = ['a', 'b', 'c', 'd'].map(node);

  it('walks the matches in model order and wraps around', () => {
    const ids = new Set(['b', 'd']);
    expect(nextMatchNode(nodes, ids, null).id).toBe('b');
    expect(nextMatchNode(nodes, ids, 'b').id).toBe('d');
    expect(nextMatchNode(nodes, ids, 'd').id).toBe('b');
    expect(nextMatchNode(nodes, ids, 'gone').id).toBe('b');
  });

  it('is null without a drawn match or without a search', () => {
    expect(nextMatchNode(nodes, new Set(['z']), null)).toBeNull();
    expect(nextMatchNode(nodes, null, null)).toBeNull();
  });
});

describe('locateStatus', () => {
  const role = { characters: [{ id: 'a', visible: true }, { id: 'h', visible: false }, { id: 'u', visible: true }, { id: 'd', visible: false }] };
  const model = { byId: new Map([['a', {}], ['d', {}]]) };

  it('is ok for a drawn node, even one unchecked since the last generate', () => {
    expect(locateStatus(model, role, 'a')).toBe('ok');
    expect(locateStatus(model, role, 'd')).toBe('ok');
  });

  it('tells a hidden character from one not yet placed', () => {
    expect(locateStatus(model, role, 'h')).toBe('hidden');
    expect(locateStatus(model, role, 'u')).toBe('unplaced');
  });
});

describe('splitEdges', () => {
  const edges = [{ a: { id: 'a' }, b: { id: 'b' } }, { a: { id: 'a' }, b: { id: 'c' } }];
  const relations = new Set(['b|a']);

  it('splits the lines and reuses the split while nothing changes', () => {
    const first = splitEdges(edges, relations);
    expect(first.lit).toEqual([edges[0]]);
    expect(first.dimmed).toEqual([edges[1]]);
    expect(splitEdges(edges, relations)).toBe(first);
    expect(splitEdges(edges, new Set()).lit).toEqual([]);
    expect(splitEdges([...edges], relations)).not.toBe(first);
  });
});
