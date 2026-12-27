// The example list of the first run.
import { describe, it, expect } from 'vitest';
import { createExampleRole } from '../src/ui/example.js';
import { serializeRole, parseRole } from '../src/model/fileFormat.js';
import { buildLinks, computeLayout } from '../src/layout/force.js';
import { getRelation } from '../src/model/role.js';
import { meets, presentAt } from '../src/model/missions.js';
import { showScene, DEAD_ID } from '../src/model/timeline.js';
import { sceneChanges } from '../src/model/changes.js';
import { fitView } from '../src/map/viewport.js';

const GROUPS = [
  ['Lira', 'Brom', 'Sela', 'Tavi'],
  ['Morwen', 'Vex', 'Grum', 'Nyx'],
];

describe('createExampleRole', () => {
  const role = createExampleRole();

  it('is the role «Ejemplo» with 8 visible characters, distinct colors and properties', () => {
    expect(role.name).toBe('Ejemplo');
    expect(role.characters.map((c) => c.name)).toEqual(['Lira', 'Sela', 'Morwen', 'Vex', 'Grum', 'Nyx', 'Tavi', 'Brom']);
    expect(new Set(role.characters.map((c) => c.color)).size).toBe(8);
    expect(role.characters.every((c) => c.visible && c.properties.length >= 2)).toBe(true);
  });

  it('has one pending mission in the inn, which only some of those there can meet', () => {
    const [mission, ...more] = role.missions;
    expect([more, mission.name, mission.placeName, mission.status]).toEqual([[], 'La llave del sótano', 'Taberna', 'pending']);
    const there = presentAt(role, mission).map((id) => role.characters.find((c) => c.id === id));
    expect(there.map((c) => c.name)).toEqual(['Lira', 'Sela', 'Tavi', 'Brom']);
    expect(there.filter((c) => meets(c, mission.requirements[0])).map((c) => c.name)).toEqual(['Tavi']);
  });

  it('round-trips through the file format', () => {
    const file = serializeRole(role);
    expect(serializeRole(parseRole(JSON.parse(JSON.stringify(file))))).toEqual(file);
  });

  it('has negative and one-way relations, with a type on every one', () => {
    expect(buildLinks(role).links.some((l) => l.w < 0)).toBe(true);
    const relations = Object.entries(role.relations);
    expect(relations.every(([, r]) => r.v !== 0 && r.t !== '')).toBe(true);
    const oneWay = relations.filter(([key]) => {
      const [a, b] = key.split('|');
      return getRelation(role, b, a).v === 0;
    });
    expect(oneWay.length).toBeGreaterThanOrEqual(2);
  });

  it('comes with its map laid out as two separate clusters', () => {
    const points = role.characters.map((c) => ({ group: GROUPS[0].includes(c.name) ? 0 : 1, at: role.positions[c.id] }));
    expect(points.every((p) => p.at)).toBe(true);
    const within = [];
    const between = [];
    points.forEach((p, i) => {
      for (const q of points.slice(i + 1)) {
        (p.group === q.group ? within : between).push(Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]));
      }
    });
    const mean = (list) => list.reduce((sum, d) => sum + d, 0) / list.length;
    expect(mean(within)).toBeLessThan(mean(between) * 0.6);
  });

  // Names are only drawn from zoom 0.5 up. 860x400 is the map area of a short laptop window.
  it('shows the names in a short map area, on first run and after «Generar mapa»', () => {
    const { nodes, links } = buildLinks(role);
    for (const positions of [role.positions, computeLayout(nodes, links)]) {
      expect(fitView(positions, [860, 400], 70).scale).toBeGreaterThanOrEqual(0.5);
    }
  });
});

describe('the scenes of the example', () => {
  const role = createExampleRole();

  it('has three labelled scenes, the first one on screen and without statuses', () => {
    expect(role.scenes.map((s) => s.name)).toEqual(['El encuentro', 'La pelea en la taberna', 'La emboscada']);
    expect(role.scenes.every((s) => s.label)).toBe(true);
    expect(role.sceneId).toBe(role.scenes[0].id);
    expect(role.statuses).toEqual({});
    expect(role.statusDefs.map((d) => d.name)).toEqual(['Muerto', 'Herido']);
  });

  it('changes relations and statuses from each scene to the next, and someone dies in the last', () => {
    for (const scene of role.scenes.slice(1)) {
      showScene(role, scene.id);
      const changes = sceneChanges(role);
      expect(changes.relations.size + changes.removed.size).toBeGreaterThan(0);
      expect(changes.characters.size).toBeGreaterThan(0);
    }
    expect(Object.values(role.statuses).flat()).toContain(DEAD_ID);
  });
});

describe('the map of the example', () => {
  const role = createExampleRole();
  const [map] = role.maps;
  const [first, second] = role.scenes;

  it('has places and characters standing on them, some of whom move in the second scene', () => {
    expect(role.maps).toHaveLength(1);
    expect(first.maps[map.id].layers[0].places.length).toBeGreaterThanOrEqual(2);
    const placed = Object.keys(first.spots);
    expect(placed.length).toBeGreaterThanOrEqual(2);
    expect(placed.some((id) => second.spots[id]?.x !== first.spots[id].x || second.spots[id]?.y !== first.spots[id].y)).toBe(true);
    expect(second.maps[map.id]).toBe(first.maps[map.id]);
  });

  it('has walls and a label drawn around the inn, from the first scene on', () => {
    const { marks, fill } = first.maps[map.id].layers[0].drawing;
    expect(fill).toBeNull();
    expect(marks.map((m) => m.kind)).toContain('stroke');
    expect(marks.find((m) => m.kind === 'text').text).toBe('Entrada');
    expect(role.scenes.every((s) => s.maps[map.id] === first.maps[map.id])).toBe(true);
  });
});
