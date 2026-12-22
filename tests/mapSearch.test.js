import { describe, it, expect } from 'vitest';
import { edgeMatches, nextMatchNode } from '../src/ui/map.js';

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
