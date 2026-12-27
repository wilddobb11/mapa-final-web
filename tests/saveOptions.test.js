// When saving a file shows the loading screen.
import { describe, it, expect } from 'vitest';
import { saveLoadingOptions, IMMEDIATE_SAVE_CHARACTERS } from '../src/ui/roleFiles.js';

describe('saveLoadingOptions', () => {
  it('shows the overlay at once only for large roles', () => {
    const roleOf = (n) => ({ characters: { length: n }, scenes: [{ tableId: 't' }] });
    expect(saveLoadingOptions(roleOf(IMMEDIATE_SAVE_CHARACTERS + 1)).delay).toBe(0);
    expect(saveLoadingOptions(roleOf(IMMEDIATE_SAVE_CHARACTERS)).delay).toBeUndefined();
    expect(saveLoadingOptions(roleOf(3)).message).toBe('Guardando archivo…');
  });

  it('counts every distinct relations table of a long timeline', () => {
    const timeline = (n, tables, scenes = tables) => ({
      characters: { length: n },
      scenes: Array.from({ length: scenes }, (_, i) => ({ tableId: `t${i % tables}` })),
    });
    expect(saveLoadingOptions(timeline(500, 150)).delay).toBe(0);
    expect(saveLoadingOptions(timeline(100, 150)).delay).toBeUndefined();
    expect(saveLoadingOptions(timeline(500, 1, 150)).delay).toBeUndefined(); // shared: written once
  });
});
