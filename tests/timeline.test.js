// Scenes and statuses: adding, copying, moving and deleting.
import { describe, it, expect } from 'vitest';
import {
  createRole,
  addCharacter,
  removeCharacter,
  setRelation,
  getRelation,
  setStatus,
  saveStatusDef,
  isSameStatusDef,
  removeStatusDef,
  RoleError,
} from '../src/model/role.js';
import { createJournal, recordInto, revert } from '../src/model/journal.js';
import {
  ensureTimeline,
  currentScene,
  showScene,
  newScene,
  duplicateScene,
  moveScene,
  deleteScene,
  renameScene,
} from '../src/model/timeline.js';

// Three scenes, each with its own value for Ana -> Beto (1, 2, 3); scene 1 is shown.
function threeScenes() {
  const role = createRole('R');
  const ana = addCharacter(role, { name: 'Ana' });
  const beto = addCharacter(role, { name: 'Beto' });
  setRelation(role, ana.id, beto.id, { value: 1, type: '' });
  for (const value of [2, 3]) {
    newScene(role);
    setRelation(role, ana.id, beto.id, { value, type: '' });
  }
  showScene(role, role.scenes[0].id);
  return { role, ana, beto };
}

const valuesOf = (role, a, b) => role.scenes.map((s) => s.relations[`${a.id}|${b.id}`].v);
const snapshot = (role) => structuredClone({ scenes: role.scenes, sceneId: role.sceneId });
const aliased = (role) => {
  expect(role.relations).toBe(currentScene(role).relations);
  expect(role.statuses).toBe(currentScene(role).statuses);
};

describe('timeline', () => {
  it('a new role has one empty scene "Escena 1" and the status "Muerto"', () => {
    const role = createRole('R');
    expect(role.scenes).toHaveLength(1);
    expect(role.scenes[0]).toMatchObject({ name: 'Escena 1', label: '', relations: {}, statuses: {} });
    expect(role.sceneId).toBe(role.scenes[0].id);
    expect(role.statusDefs).toEqual([{ id: 'muerto', name: 'Muerto', color: '#777777', symbol: '✝' }]);
    aliased(role);
  });

  it('ensureTimeline puts an existing matrix into scene 1 and leaves a timeline alone', () => {
    const old = { id: 'x', name: 'Viejo', characters: [], relations: { 'a|b': { v: 4, t: '' } }, positions: {} };
    const relations = old.relations;
    ensureTimeline(old);
    expect(old.scenes).toHaveLength(1);
    expect(old.scenes[0].relations).toBe(relations);
    aliased(old);
    const scenes = old.scenes;
    ensureTimeline(old);
    expect(old.scenes).toBe(scenes);
  });

  it('newScene copies the last scene, appends it and shows it', () => {
    const { role, ana, beto } = threeScenes();
    const scene = newScene(role);
    expect(role.scenes.indexOf(scene)).toBe(3);
    expect(role.sceneId).toBe(scene.id);
    expect(scene.name).toBe('Escena 4');
    expect(getRelation(role, ana.id, beto.id).v).toBe(3);
    expect(scene.tableId).toBe(role.scenes[2].tableId);
    expect(scene.relations).toBe(role.scenes[2].relations);
    aliased(role);
  });

  it('duplicateScene inserts the copy right after the given scene', () => {
    const { role, ana, beto } = threeScenes();
    const copy = duplicateScene(role, role.scenes[0].id);
    expect(role.scenes.indexOf(copy)).toBe(1);
    expect(copy.name).toBe('Escena 1 (copia)');
    expect(role.sceneId).toBe(copy.id);
    expect(valuesOf(role, ana, beto)).toEqual([1, 1, 2, 3]);
    expect(copy.statuses).not.toBe(role.scenes[0].statuses);
  });

  it('moveScene changes only the order', () => {
    const { role } = threeScenes();
    const before = snapshot(role).scenes;
    moveScene(role, role.scenes[2].id, 0);
    expect(role.scenes).toEqual([before[2], before[0], before[1]]);
    aliased(role);
    moveScene(role, role.scenes[0].id, 99);
    expect(role.scenes).toEqual(before);
  });

  it('deleteScene shows the previous scene, or the next for the first', () => {
    const { role } = threeScenes();
    const [first, second, third] = role.scenes.map((s) => s.id);
    showScene(role, third);
    deleteScene(role, third);
    expect(role.sceneId).toBe(second);
    showScene(role, first);
    deleteScene(role, first);
    expect(role.sceneId).toBe(second);
    aliased(role);
    expect(() => deleteScene(role, second)).toThrow(RoleError);
    expect(role.scenes).toHaveLength(1);
  });

  it('deleting another scene keeps the one shown', () => {
    const { role } = threeScenes();
    const shown = role.sceneId;
    deleteScene(role, role.scenes[1].id);
    expect(role.sceneId).toBe(shown);
  });

  it('renameScene changes name and label and rejects an empty name', () => {
    const { role } = threeScenes();
    renameScene(role, role.scenes[1].id, { name: ' Huida ', label: ' Día 2 noche ' });
    expect(role.scenes[1]).toMatchObject({ name: 'Huida', label: 'Día 2 noche' });
    expect(() => renameScene(role, role.scenes[1].id, { name: ' ', label: '' })).toThrow(/nombre/i);
  });

  const operations = {
    newScene: (role) => newScene(role),
    duplicateScene: (role) => duplicateScene(role, role.scenes[1].id),
    moveScene: (role) => moveScene(role, role.scenes[0].id, 2),
    deleteScene: (role) => deleteScene(role, role.scenes[0].id),
    renameScene: (role) => renameScene(role, role.scenes[0].id, { name: 'X', label: 'y' }),
  };
  for (const [name, run] of Object.entries(operations)) {
    it(`${name} can be reverted`, () => {
      const { role } = threeScenes();
      const before = snapshot(role);
      const journal = createJournal();
      recordInto(journal, () => run(role));
      revert(role, journal.entries);
      expect(snapshot(role)).toEqual(before);
      aliased(role);
    });
  }
});

describe('edits stay in their scene', () => {
  const recorded = (role, fn) => {
    const journal = createJournal();
    recordInto(journal, () => fn(role));
    return () => revert(role, journal.entries);
  };

  it('editing a copy leaves the original unchanged, and the reverse', () => {
    const { role, ana, beto } = threeScenes();
    duplicateScene(role, role.scenes[0].id);
    setRelation(role, ana.id, beto.id, { value: 9, type: '' });
    expect(valuesOf(role, ana, beto)).toEqual([1, 9, 2, 3]);
    newScene(role);
    showScene(role, role.scenes[3].id);
    setRelation(role, ana.id, beto.id, { value: -5, type: 'x' });
    expect(valuesOf(role, ana, beto)).toEqual([1, 9, 2, -5, 3]);
    aliased(role);
  });

  it('undoing an edit restores the value and the sharing', () => {
    const { role, ana, beto } = threeScenes();
    const copy = duplicateScene(role, role.scenes[0].id);
    const undo = recorded(role, () => setRelation(role, ana.id, beto.id, { value: 9, type: '' }));
    expect(copy.tableId).not.toBe(role.scenes[0].tableId);
    undo();
    expect(valuesOf(role, ana, beto)).toEqual([1, 1, 2, 3]);
    expect(copy.tableId).toBe(role.scenes[0].tableId);
    expect(copy.relations).toBe(role.scenes[0].relations);
    aliased(role);
  });

  it('writing the value a shared table already has keeps it shared', () => {
    const { role, ana, beto } = threeScenes();
    const copy = duplicateScene(role, role.scenes[0].id);
    setRelation(role, ana.id, beto.id, { value: 1, type: '' });
    expect(copy.relations).toBe(role.scenes[0].relations);
  });

  it('a status belongs to the scene where it is set', () => {
    const { role, ana } = threeScenes();
    const copy = duplicateScene(role, role.scenes[0].id);
    const undo = recorded(role, () => setStatus(role, ana.id, 'muerto', true));
    expect(copy.statuses).toEqual({ [ana.id]: ['muerto'] });
    expect(role.scenes[0].statuses).toEqual({});
    undo();
    expect(copy.statuses).toEqual({});
    setStatus(role, ana.id, 'muerto', true);
    setStatus(role, ana.id, 'muerto', false);
    expect(copy.statuses).toEqual({});
    expect(() => setStatus(role, ana.id, 'nada', true)).toThrow(RoleError);
  });

  it('removing a character clears every scene, and undo restores all with the sharing', () => {
    const { role, ana, beto } = threeScenes();
    duplicateScene(role, role.scenes[0].id);
    setStatus(role, beto.id, 'muerto', true);
    const before = snapshot(role);
    const undo = recorded(role, () => removeCharacter(role, beto.id));
    expect(role.scenes.every((s) => Object.keys(s.relations).length === 0)).toBe(true);
    expect(role.scenes.every((s) => !s.statuses[beto.id])).toBe(true);
    undo();
    expect(snapshot(role)).toEqual(before);
    expect(role.scenes[1].relations).toBe(role.scenes[0].relations);
    expect(getRelation(role, ana.id, beto.id).v).toBe(1);
  });

  it('status definitions can be added, edited and removed from every scene', () => {
    const { role, ana } = threeScenes();
    const hurt = saveStatusDef(role, { name: ' Herido ', color: '#F00', symbol: ' 🩹 ' });
    expect(hurt).toMatchObject({ name: 'Herido', color: '#ff0000', symbol: '🩹' });
    saveStatusDef(role, { id: hurt.id, name: 'Muy herido', color: '#f00', symbol: '🩹' });
    expect(role.statusDefs.map((d) => d.name)).toEqual(['Muerto', 'Muy herido']);
    setStatus(role, ana.id, hurt.id, true);
    showScene(role, role.scenes[2].id);
    setStatus(role, ana.id, hurt.id, true);
    const before = snapshot(role);
    const defs = role.statusDefs;
    const undo = recorded(role, () => removeStatusDef(role, hurt.id));
    expect(role.statusDefs).toHaveLength(1);
    expect(role.scenes.every((s) => !s.statuses[ana.id])).toBe(true);
    undo();
    expect(snapshot(role)).toEqual(before);
    expect(role.statusDefs).toEqual(defs);
  });

  it('knows when saving a status would change nothing', () => {
    const role = createRole('R');
    const hurt = saveStatusDef(role, { name: 'Herido', color: '#f00', symbol: '🩹' });
    const same = { id: hurt.id, name: ' Herido ', color: '#F00', symbol: '🩹 ' };
    expect(isSameStatusDef(role, same)).toBe(true);
    expect(isSameStatusDef(role, { ...same, name: 'Grave' })).toBe(false);
    expect(isSameStatusDef(role, { ...same, color: '#000' })).toBe(false);
    expect(isSameStatusDef(role, { ...same, symbol: 'x' })).toBe(false);
    expect(isSameStatusDef(role, { name: 'Herido', color: '#f00', symbol: '🩹' })).toBe(false); // a new one
  });

  it('rejects an empty name or symbol, and "Muerto" cannot be removed or renamed', () => {
    const role = createRole('R');
    expect(() => saveStatusDef(role, { name: ' ', color: '#000', symbol: 'x' })).toThrow(/nombre/i);
    expect(() => saveStatusDef(role, { name: 'A', color: '#000', symbol: ' ' })).toThrow(/símbolo/i);
    expect(() => removeStatusDef(role, 'muerto')).toThrow(RoleError);
    expect(() => saveStatusDef(role, { id: 'muerto', name: 'Vivo', color: '#000', symbol: 'x' })).toThrow(RoleError);
  });
});
