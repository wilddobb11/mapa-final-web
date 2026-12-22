// Moving along the timeline and naming the scene on screen.
import { currentScene } from './timeline.js';

// The id of the scene `delta` places away, stopping at the ends.
export function stepScene(role, delta) {
  const index = role.scenes.indexOf(currentScene(role)) + delta;
  return role.scenes[Math.max(0, Math.min(index, role.scenes.length - 1))].id;
}

// "Name · label (3 de 30)".
export function sceneCaption(role) {
  const scene = currentScene(role);
  const title = scene.label ? `${scene.name} · ${scene.label}` : scene.name;
  return `${title} (${role.scenes.indexOf(scene) + 1} de ${role.scenes.length})`;
}
