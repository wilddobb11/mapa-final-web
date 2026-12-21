import { describe, it, expect } from 'vitest';
import { saveLoadingOptions, IMMEDIATE_SAVE_CHARACTERS } from '../src/ui/topbar.js';

describe('saveLoadingOptions', () => {
  it('shows the overlay at once only for large roles', () => {
    const roleOf = (n) => ({ characters: { length: n } });
    expect(saveLoadingOptions(roleOf(IMMEDIATE_SAVE_CHARACTERS + 1)).delay).toBe(0);
    expect(saveLoadingOptions(roleOf(IMMEDIATE_SAVE_CHARACTERS)).delay).toBeUndefined();
    expect(saveLoadingOptions(roleOf(3)).message).toBe('Guardando archivo…');
  });
});
