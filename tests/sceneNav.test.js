// Moving between scenes and the caption of the one on screen.
import { describe, expect, it } from 'vitest';
import { createRole } from '../src/model/role.js';
import { newScene, renameScene, showScene } from '../src/model/timeline.js';
import { sceneCaption, stepScene } from '../src/model/sceneNav.js';

function threeScenes() {
  const role = createRole('Campaña');
  newScene(role);
  newScene(role);
  return role;
}

describe('stepScene', () => {
  it('gives the previous and the next scene', () => {
    const role = threeScenes();
    const [first, second, third] = role.scenes.map((s) => s.id);
    showScene(role, second);
    expect(stepScene(role, -1)).toBe(first);
    expect(stepScene(role, 1)).toBe(third);
  });

  it('stops at both ends', () => {
    const role = threeScenes();
    const [first, , third] = role.scenes.map((s) => s.id);
    showScene(role, first);
    expect(stepScene(role, -1)).toBe(first);
    showScene(role, third);
    expect(stepScene(role, 1)).toBe(third);
  });
});

describe('sceneCaption', () => {
  it('names the scene and its place', () => {
    const role = threeScenes();
    showScene(role, role.scenes[1].id);
    expect(sceneCaption(role)).toBe('Escena 2 (2 de 3)');
  });

  it('adds the label when there is one', () => {
    const role = threeScenes();
    renameScene(role, role.sceneId, { name: 'La taberna', label: 'Día 1, noche' });
    expect(sceneCaption(role)).toBe('La taberna · Día 1, noche (3 de 3)');
  });
});
