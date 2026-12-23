// What differs between the scene on screen and the one before it in the current order.
import { currentScene } from './timeline.js';

const sameRelation = (a, b) => a.v === b.v && a.t === b.t;

const sameStatuses = (a = [], b = []) => a.length === b.length && a.every((id) => b.includes(id));

// `relations`: "from|to" keys added or changed. `removed`: keys gone. `characters`: ids whose statuses
// changed. All empty on the first scene.
export function sceneChanges(role) {
  const relations = new Set();
  const removed = new Set();
  const characters = new Set();
  const index = role.scenes.indexOf(currentScene(role));
  if (index > 0) {
    const scene = role.scenes[index];
    const before = role.scenes[index - 1];
    if (scene.relations !== before.relations) {
      for (const key in scene.relations) {
        const old = before.relations[key];
        if (!old || !sameRelation(old, scene.relations[key])) relations.add(key);
      }
      for (const key in before.relations) if (!(key in scene.relations)) removed.add(key);
    }
    for (const id of new Set([...Object.keys(scene.statuses), ...Object.keys(before.statuses)])) {
      if (!sameStatuses(scene.statuses[id], before.statuses[id])) characters.add(id);
    }
  }
  return { relations, removed, characters };
}
