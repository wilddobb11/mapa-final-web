// The texts and the order of the cards of "Mis roles".
import { describe, it, expect } from 'vitest';
import { byLastChange, countsText, modifiedText } from '../src/model/roleSummary.js';

const roleOf = (characters, maps, scenes) => ({ characters: Array(characters), maps: Array(maps), scenes: Array(scenes) });
const at = (...date) => new Date(...date).getTime();
const now = at(2026, 11, 26, 15, 0);

describe('countsText', () => {
  it('counts characters, maps and scenes, one or many', () => {
    expect(countsText(roleOf(24, 3, 12))).toBe('24 personajes · 3 mapas · 12 escenas');
    expect(countsText(roleOf(1, 0, 1))).toBe('1 personaje · 0 mapas · 1 escena');
    expect(countsText(roleOf(0, 1, 2))).toBe('0 personajes · 1 mapa · 2 escenas');
  });
});

describe('modifiedText', () => {
  it.each([
    [at(2026, 11, 26, 14, 59, 30), 'Modificado hace un momento'],
    [at(2026, 11, 26, 14, 59), 'Modificado hace 1 minuto'],
    [at(2026, 11, 26, 14, 55), 'Modificado hace 5 minutos'],
    [at(2026, 11, 26, 14, 0), 'Modificado hace 1 hora'],
    [at(2026, 11, 26, 11, 30), 'Modificado hace 3 horas'],
    [at(2026, 11, 26, 0, 0), 'Modificado hace 15 horas'],
    [at(2026, 11, 25, 23, 59), 'Modificado ayer'],
    [at(2026, 11, 25, 0, 0), 'Modificado ayer'],
    [at(2026, 11, 24, 23, 59), 'Modificado el 24 de diciembre'],
    [at(2025, 11, 12, 10, 0), 'Modificado el 12 de diciembre de 2025'],
    [at(2026, 11, 27, 10, 0), 'Modificado hace un momento'], // the clock was changed
    [undefined, ''],
  ])('%s: %s', (ms, text) => {
    expect(modifiedText(ms, now)).toBe(text);
  });

  it('just after midnight still counts minutes', () => {
    expect(modifiedText(at(2026, 11, 25, 23, 50), at(2026, 11, 26, 0, 10))).toBe('Modificado hace 20 minutos');
  });
});

describe('byLastChange', () => {
  it('puts the newest first and the undated last, in their order, in a new array', () => {
    const roles = [{ id: 'a' }, { id: 'b', modifiedAt: 1 }, { id: 'c' }, { id: 'd', modifiedAt: 5 }];
    expect(byLastChange(roles).map((r) => r.id)).toEqual(['d', 'b', 'a', 'c']);
    expect(roles.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});
