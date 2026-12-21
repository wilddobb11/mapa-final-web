import { describe, it, expect } from 'vitest';
import { buildModel, NODE_RADIUS } from '../src/ui/map.js';
import { createRole, addCharacter, setRelation, setPositions } from '../src/model/role.js';

describe('buildModel node size', () => {
  it('gives every node the same radius, whatever its number of relations', () => {
    const role = createRole('r');
    const ids = [];
    for (let i = 0; i < 12; i++) ids.push(addCharacter(role, { name: `P${i}` }).id);
    // P0 relates to everyone, P1 also to P2, the rest to nobody else.
    for (let i = 1; i < ids.length; i++) setRelation(role, ids[0], ids[i], { value: 1 });
    setRelation(role, ids[1], ids[2], { value: -1 });
    setPositions(role, Object.fromEntries(ids.map((id, i) => [id, [i * 10, i * 5]])));
    const { nodes, edges } = buildModel(role);
    expect(nodes).toHaveLength(12);
    expect(edges.length).toBeGreaterThan(5);
    for (const n of nodes) expect(n.r).toBe(NODE_RADIUS);
    expect(NODE_RADIUS).toBe(20);
  });
});
