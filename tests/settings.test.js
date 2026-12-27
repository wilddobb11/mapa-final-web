// What the settings remember, with damaged values and blocked storage.
import { describe, it, expect } from 'vitest';
import { AUTOSAVE_CHOICES, DEFAULT_AUTOSAVE_MINUTES, getAutosaveMinutes, setAutosaveMinutes, getLayersPanel, setLayersPanel, getAspectOpen, setAspectOpen, getPanelFolded, setPanelFolded, getFading, setFading } from '../src/model/settings.js';

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}
const throwing = {
  getItem() { throw new Error('blocked'); },
  setItem() { throw new Error('blocked'); },
};
const KEY = 'friends:settings';

describe('settings', () => {
  it('has the agreed choices and default', () => {
    expect(AUTOSAVE_CHOICES).toEqual([0, 1, 2, 5, 10, 15, 30, 60]);
    expect(DEFAULT_AUTOSAVE_MINUTES).toBe(1);
  });

  it('defaults to 1 minute when nothing is stored', () => {
    expect(getAutosaveMinutes(fakeStorage())).toBe(1);
  });

  it('returns a stored valid choice, including 0 (disabled)', () => {
    for (const m of AUTOSAVE_CHOICES) {
      expect(getAutosaveMinutes(fakeStorage({ [KEY]: JSON.stringify({ autosaveMinutes: m }) }))).toBe(m);
    }
  });

  it('falls back to 1 for 3, 61, -1, a string, null or broken JSON', () => {
    for (const bad of [3, 61, -1, '5', null]) {
      expect(getAutosaveMinutes(fakeStorage({ [KEY]: JSON.stringify({ autosaveMinutes: bad }) }))).toBe(1);
    }
    expect(getAutosaveMinutes(fakeStorage({ [KEY]: '{oops' }))).toBe(1);
    expect(getAutosaveMinutes(fakeStorage({ [KEY]: 'null' }))).toBe(1);
  });

  it('setAutosaveMinutes rejects values outside the list and writes nothing', () => {
    const s = fakeStorage();
    expect(setAutosaveMinutes(3, s)).toBe(false);
    expect(setAutosaveMinutes('5', s)).toBe(false);
    expect(s.data.size).toBe(0);
  });

  it('setAutosaveMinutes stores a valid choice', () => {
    const s = fakeStorage();
    expect(setAutosaveMinutes(0, s)).toBe(true);
    expect(getAutosaveMinutes(s)).toBe(0);
  });

  it('setAutosaveMinutes keeps other settings keys', () => {
    const s = fakeStorage({ [KEY]: JSON.stringify({ other: 'x', autosaveMinutes: 2 }) });
    expect(setAutosaveMinutes(10, s)).toBe(true);
    expect(JSON.parse(s.data.get(KEY))).toEqual({ other: 'x', autosaveMinutes: 10 });
  });

  it('returns 1 and false when storage throws', () => {
    expect(getAutosaveMinutes(throwing)).toBe(1);
    expect(setAutosaveMinutes(5, throwing)).toBe(false);
  });
});

describe('the "Aspecto" box and the list of characters', () => {
  it.each([
    ['open', getAspectOpen, setAspectOpen],
    ['folded', getPanelFolded, setPanelFolded],
  ])('is not %s until it is asked for, and remembers it', (_, get, set) => {
    const s = fakeStorage();
    expect(get(s)).toBe(false);
    expect(set(true, s)).toBe(true);
    expect(get(s)).toBe(true);
    expect([get(throwing), set(true, throwing)]).toEqual([false, false]);
  });
});

describe('layers panel', () => {
  const memory = () => {
    const data = new Map();
    return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  };

  it('is a dropdown until it is fixed, and remembers it', () => {
    const storage = memory();
    expect(getLayersPanel(storage)).toBe('dropdown');
    expect(setLayersPanel('fixed', storage)).toBe(true);
    expect(getLayersPanel(storage)).toBe('fixed');
  });

  it('refuses anything else and keeps the other settings', () => {
    const storage = memory();
    setAutosaveMinutes(5, storage);
    expect(setLayersPanel('floating', storage)).toBe(false);
    setLayersPanel('fixed', storage);
    expect([getLayersPanel(storage), getAutosaveMinutes(storage)]).toEqual(['fixed', 5]);
  });
});

describe('fading of far lines', () => {
  it('is off at 70 % at first, and each map tab remembers its own', () => {
    const s = fakeStorage();
    expect(getFading('map', s)).toEqual({ on: false, amount: 0.7 });
    expect(setFading('places', { on: true, amount: 0.4 }, s)).toBe(true);
    expect(getFading('places', s)).toEqual({ on: true, amount: 0.4 });
    expect(getFading('map', s)).toEqual({ on: false, amount: 0.7 });
    setFading('map', { on: true, amount: 0.9 }, s);
    expect(getFading('places', s)).toEqual({ on: true, amount: 0.4 });
  });

  it('gives the first values for damaged ones or blocked storage', () => {
    const s = fakeStorage();
    for (const map of [null, 3, { on: 'yes', amount: 'x' }, { on: 1, amount: 7 }, { amount: 0 }]) {
      s.setItem('friends:settings', JSON.stringify({ fading: { map } }));
      expect(getFading('map', s)).toEqual({ on: false, amount: 0.7 });
    }
    expect(getFading('map', throwing)).toEqual({ on: false, amount: 0.7 });
    expect(setFading('map', { on: true, amount: 0.5 }, throwing)).toBe(false);
  });
});
