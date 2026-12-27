// Statuses of a character as they are shown.
import { describe, expect, it } from 'vitest';
import { createRole, addCharacter, setStatus, saveStatusDef, setPositions } from '../src/model/role.js';
import { newScene, showScene, DEAD_ID } from '../src/model/timeline.js';
import { statusesOf, statusSymbols, isDead, nameWithStatuses } from '../src/model/statusView.js';
import { buildModel } from '../src/ui/map.js';

function setup() {
  const role = createRole('r');
  const ana = addCharacter(role, { name: 'Ana' }).id;
  const hurt = saveStatusDef(role, { name: 'Herido', color: '#cc0000', symbol: 'H' }).id;
  return { role, ana, hurt };
}

describe('statuses of a character', () => {
  it('gives nothing without statuses', () => {
    const { role, ana } = setup();
    expect(statusesOf(role, ana)).toEqual([]);
    expect(statusSymbols(role, ana)).toBe('');
    expect(isDead(role, ana)).toBe(false);
    expect(nameWithStatuses(role, role.characters[0])).toBe('Ana');
  });

  it('follows the order of the definitions, not the order they were set', () => {
    const { role, ana, hurt } = setup();
    setStatus(role, ana, hurt, true);
    setStatus(role, ana, DEAD_ID, true);
    expect(statusSymbols(role, ana)).toBe('✝ H');
    expect(isDead(role, ana)).toBe(true);
    expect(nameWithStatuses(role, role.characters[0])).toBe('Ana (Muerto, Herido)');
  });

  it('reads the scene on screen', () => {
    const { role, ana, hurt } = setup();
    newScene(role);
    setStatus(role, ana, hurt, true);
    showScene(role, role.scenes[0].id);
    expect(statusSymbols(role, ana)).toBe('');
  });
});

describe('statuses on the map', () => {
  it('gives the node its statuses and whether it is dead', () => {
    const { role, ana } = setup();
    setPositions(role, { [ana]: [0, 0] });
    expect(buildModel(role).nodes[0]).not.toHaveProperty('statuses');
    setStatus(role, ana, DEAD_ID, true);
    const [node] = buildModel(role).nodes;
    expect(node.dead).toBe(true);
    expect(node.statuses.map((s) => s.symbol)).toEqual(['✝']);
  });
});
