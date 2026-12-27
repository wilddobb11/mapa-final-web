// Light and dark theme: the choice, the system, what is remembered and the contrast of the colors.
import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { resolveTheme, readChoice, saveChoice, createTheme, MAP_PALETTE } from '../src/ui/theme.js';
import { valueShade } from '../src/ui/matrix.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

const blocked = {
  getItem() {
    throw new Error('blocked');
  },
  setItem() {
    throw new Error('blocked');
  },
};

function memory(initial = {}) {
  const data = { ...initial };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = String(v)) };
}

afterEach(() => vi.unstubAllGlobals());

describe('resolveTheme', () => {
  it('follows the system while there is no explicit choice', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });
  it('prefers the explicit choice over the system', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
  it('ignores unknown stored values', () => {
    expect(resolveTheme('blue', true)).toBe('dark');
    expect(resolveTheme('', false)).toBe('light');
  });
});

describe('stored choice', () => {
  it('is remembered', () => {
    vi.stubGlobal('localStorage', memory());
    expect(readChoice()).toBe(null);
    saveChoice('dark');
    expect(readChoice()).toBe('dark');
  });
  it('does not throw when storage is blocked', () => {
    vi.stubGlobal('localStorage', blocked);
    expect(readChoice()).toBe(null);
    expect(() => saveChoice('dark')).not.toThrow();
  });
});

describe('theme chosen in another tab', () => {
  it('is applied on the storage event for the theme key only', () => {
    const storage = memory({ 'friends:theme': 'light' });
    const listeners = {};
    const root = { dataset: {} };
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('document', { documentElement: root });
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: false, addEventListener() {} }),
      addEventListener: (type, listener) => (listeners[type] = listener),
    });
    let redraws = 0;
    const theme = createTheme(() => redraws++);

    storage.setItem('friends:theme', 'dark');
    listeners.storage({ key: 'friends:roles' });
    expect(root.dataset.theme).toBe('light');
    listeners.storage({ key: 'friends:theme' });
    expect(root.dataset.theme).toBe('dark');
    expect(theme.current()).toBe('dark');
    expect(redraws).toBe(1);
    theme.set('light');
    expect([root.dataset.theme, readChoice(), redraws]).toEqual(['light', 'light', 2]);
  });
});

describe('placeholders', () => {
  it('use the muted color at full opacity', () => {
    expect(css).toMatch(/::placeholder\s*{\s*color: var\(--muted\);\s*opacity: 1;\s*}/);
  });
});

describe('pre-paint script in index.html', () => {
  const script = read('../index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  const run = (storage, systemDark) => {
    const document = { documentElement: { dataset: {} } };
    new Function('localStorage', 'matchMedia', 'document', script)(storage, () => ({ matches: systemDark }), document);
    return document.documentElement.dataset.theme;
  };

  it('agrees with resolveTheme', () => {
    for (const choice of [null, 'light', 'dark', 'blue']) {
      for (const systemDark of [false, true]) {
        const storage = memory(choice === null ? {} : { 'friends:theme': choice });
        expect(run(storage, systemDark)).toBe(resolveTheme(choice, systemDark));
      }
    }
    expect(run(blocked, true)).toBe('dark');
  });
});

// WCAG contrast of the colors declared in styles.css and in the canvas palette.
const rgb = (hex) => {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const luminance = (color) =>
  color
    .map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

const css = read('../src/styles.css');
const variables = (selector) => {
  const block = css.slice(css.indexOf(`${selector} {`)).split('}')[0];
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]+)\s*;/g)].map((m) => [m[1], m[2]]));
};
const themes = { light: variables(':root'), dark: variables(":root[data-theme='dark']") };

describe.each(Object.entries(themes))('%s theme contrast', (name, vars) => {
  const color = (key) => rgb(vars[key]);

  it('reaches 4.5:1 for text', () => {
    const pairs = {
      text: ['bg', 'surface', 'button-bg', 'button-hover', 'field-bg', 'map-bg', 'header-bg', 'selected-bg', 'hover-bg'],
      muted: ['bg', 'surface', 'map-bg', 'empty-bg', 'field-bg'], // field-bg: placeholders
      danger: ['button-bg', 'button-hover'],
      error: ['bg'],
      warning: ['bg'],
      'accent-text': ['accent'],
      'dim-header-text': ['dim-header-bg'],
      none: ['matrix-bg'],
      'dim-none': ['dim-bg'],
    };
    for (const [text, backgrounds] of Object.entries(pairs)) {
      for (const background of backgrounds) {
        expect(contrast(color(text), color(background)), `${text} on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('reaches 4.5:1 for every matrix value', () => {
    for (let v = -10; v <= 10; v++) {
      if (v === 0) continue;
      const { mix, strong } = valueShade(v);
      const base = color(v > 0 ? 'pos' : 'neg');
      const background = base.map((c, i) => (c * mix + color('matrix-bg')[i] * (100 - mix)) / 100);
      expect(contrast(color(strong ? 'strong-text' : 'cell-text'), background), `value ${v}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps map text readable and map lines visible', () => {
    const map = MAP_PALETTE[name];
    const background = color('map-bg');
    expect(contrast(rgb(map.text), rgb(map.halo))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(rgb(map.text), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(rgb(map.text), rgb(map.labelBg))).toBeGreaterThanOrEqual(4.5);
    for (const line of ['positive', 'negative', 'neutral', 'selected']) {
      expect(contrast(rgb(map[line]), background), line).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('valueShade', () => {
  it('grows with the absolute value', () => {
    for (let v = 2; v <= 10; v++) expect(valueShade(v).mix).toBeGreaterThan(valueShade(v - 1).mix);
    expect(valueShade(-7)).toEqual(valueShade(7));
  });
});
