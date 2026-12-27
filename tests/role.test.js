// Characters and relations of a list: adding, editing, removing and limits.
import { describe, it, expect } from 'vitest';
import {
  RoleError,
  createRole,
  addCharacter,
  updateCharacter,
  removeCharacter,
  setRelation,
  getRelation,
  normalizeColor,
} from '../src/model/role.js';

function roleWith(...names) {
  const role = createRole('Test');
  const chars = names.map((name) => addCharacter(role, { name }));
  return { role, chars };
}

describe('createRole', () => {
  it('creates an empty role', () => {
    const role = createRole('Mi rol');
    expect(role.name).toBe('Mi rol');
    expect(role.id).toBeTruthy();
    expect(role.characters).toEqual([]);
    expect(role.relations).toEqual({});
    expect(role.positions).toEqual({});
  });
});

describe('addCharacter', () => {
  it('assigns unique ids, default color, visible and trimmed name', () => {
    const role = createRole('r');
    const a = addCharacter(role, { name: '  Ana ' });
    const b = addCharacter(role, { name: 'Beto' });
    expect(a.id).not.toBe(b.id);
    expect(a.name).toBe('Ana');
    expect(a.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(a.visible).toBe(true);
    expect(a.properties).toEqual([]);
    expect(role.characters).toHaveLength(2);
  });

  it('rejects empty or whitespace names', () => {
    const role = createRole('r');
    expect(() => addCharacter(role, { name: '' })).toThrow(RoleError);
    expect(() => addCharacter(role, { name: '   ' })).toThrow(RoleError);
  });

  it('rejects duplicate names case-insensitively', () => {
    const role = createRole('r');
    addCharacter(role, { name: 'Ana' });
    expect(() => addCharacter(role, { name: ' ANA ' })).toThrow(RoleError);
  });

  it('adds more than 300 characters', () => {
    const role = createRole('r');
    for (let i = 0; i < 301; i++) addCharacter(role, { name: `c${i}` });
    expect(role.characters.length).toBe(301);
  });
});

describe('updateCharacter', () => {
  it('applies a patch and validates renames', () => {
    const { role, chars } = roleWith('Ana', 'Beto');
    updateCharacter(role, chars[0].id, { name: 'Anita', visible: false });
    expect(chars[0].name).toBe('Anita');
    expect(chars[0].visible).toBe(false);
    expect(() => updateCharacter(role, chars[0].id, { name: ' ' })).toThrow(RoleError);
    expect(() => updateCharacter(role, chars[0].id, { name: 'beto' })).toThrow(RoleError);
    expect(() => updateCharacter(role, chars[0].id, { name: 'ANITA' })).not.toThrow();
    expect(() => updateCharacter(role, 'nope', { name: 'x' })).toThrow(RoleError);
  });
});

describe('setRelation / getRelation', () => {
  it('stores value and type one way', () => {
    const { role, chars: [a, b] } = roleWith('A', 'B');
    setRelation(role, a.id, b.id, { value: 5, type: 'amigo' });
    expect(getRelation(role, a.id, b.id)).toEqual({ v: 5, t: 'amigo' });
    expect(getRelation(role, b.id, a.id)).toEqual({ v: 0, t: '' });
  });

  it('mutual sets both directions', () => {
    const { role, chars: [a, b] } = roleWith('A', 'B');
    setRelation(role, a.id, b.id, { value: -3, type: 'rival' }, true);
    expect(getRelation(role, a.id, b.id)).toEqual({ v: -3, t: 'rival' });
    expect(getRelation(role, b.id, a.id)).toEqual({ v: -3, t: 'rival' });
  });

  it('rejects invalid values and self relations', () => {
    const { role, chars: [a, b] } = roleWith('A', 'B');
    for (const value of [1.5, 11, -11, NaN, '3']) {
      expect(() => setRelation(role, a.id, b.id, { value, type: '' })).toThrow(RoleError);
    }
    expect(() => setRelation(role, a.id, a.id, { value: 1, type: '' })).toThrow(RoleError);
    expect(() => setRelation(role, a.id, 'nope', { value: 1, type: '' })).toThrow(RoleError);
  });

  it('accepts the bounds', () => {
    const { role, chars: [a, b] } = roleWith('A', 'B');
    setRelation(role, a.id, b.id, { value: 10, type: '' });
    setRelation(role, b.id, a.id, { value: -10, type: '' });
    expect(getRelation(role, a.id, b.id).v).toBe(10);
    expect(getRelation(role, b.id, a.id).v).toBe(-10);
  });

  it('value 0 with empty type deletes the entry', () => {
    const { role, chars: [a, b] } = roleWith('A', 'B');
    setRelation(role, a.id, b.id, { value: 4, type: 'x' }, true);
    setRelation(role, a.id, b.id, { value: 0, type: '' }, true);
    expect(role.relations).toEqual({});
  });

  it('value 0 with a type is kept', () => {
    const { role, chars: [a, b] } = roleWith('A', 'B');
    setRelation(role, a.id, b.id, { value: 0, type: 'neutral' });
    expect(getRelation(role, a.id, b.id)).toEqual({ v: 0, t: 'neutral' });
  });
});

describe('removeCharacter', () => {
  it('removes the character, its relations and its position', () => {
    const { role, chars: [a, b, c] } = roleWith('A', 'B', 'C');
    setRelation(role, a.id, b.id, { value: 1, type: '' }, true);
    setRelation(role, b.id, c.id, { value: 2, type: '' }, true);
    role.positions[a.id] = [1, 2];
    role.positions[b.id] = [3, 4];
    removeCharacter(role, b.id);
    expect(role.characters.map((x) => x.id)).toEqual([a.id, c.id]);
    expect(role.relations).toEqual({});
    expect(role.positions).toEqual({ [a.id]: [1, 2] });
  });

  it('throws on unknown id', () => {
    const role = createRole('r');
    expect(() => removeCharacter(role, 'nope')).toThrow(RoleError);
  });
});

describe('normalizeColor', () => {
  it('normalizes valid colors to lowercase #rrggbb', () => {
    expect(normalizeColor('#abc')).toBe('#aabbcc');
    expect(normalizeColor('#ABC')).toBe('#aabbcc');
    expect(normalizeColor('#A1B2C3')).toBe('#a1b2c3');
  });
  it('returns null for invalid values', () => {
    for (const bad of ['abc', '#abcd', '#12345g', 'rojo', '', undefined, null, 5]) {
      expect(normalizeColor(bad)).toBeNull();
    }
  });
  it('is used by addCharacter and updateCharacter', () => {
    const role = createRole('T');
    const a = addCharacter(role, { name: 'A', color: '#ABC' });
    expect(a.color).toBe('#aabbcc');
    const b = addCharacter(role, { name: 'B', color: 'nope' });
    expect(b.color).toMatch(/^#[0-9a-f]{6}$/);
    const c = addCharacter(role, { name: 'C' });
    expect(c.color).toMatch(/^#[0-9a-f]{6}$/);
    updateCharacter(role, a.id, { color: '#123' });
    expect(a.color).toBe('#112233');
    updateCharacter(role, a.id, { color: 'bad' });
    expect(a.color).toBe('#112233');
  });
});
