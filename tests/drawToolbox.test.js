// The sizes the drawing tools remember.
import { describe, expect, it } from 'vitest';
import { createSizes } from '../src/ui/drawToolbox.js';

describe('createSizes', () => {
  it('starts at the middle sizes there were before', () => {
    const sizes = createSizes();
    expect(['brush', 'line', 'rect', 'circle', 'polygon', 'erase', 'text'].map((tool) => sizes.of(tool).value)).toEqual([8, 8, 8, 8, 8, 25, 28]);
  });

  it('keeps one size for brush and shapes, one for the eraser and one for the text', () => {
    const sizes = createSizes();
    sizes.set('line', 40);
    sizes.set('erase', 90);
    expect(['brush', 'polygon', 'erase', 'text'].map((tool) => sizes.of(tool).value)).toEqual([40, 40, 90, 28]);
  });

  it('brings a size inside the range of its tool', () => {
    const sizes = createSizes();
    const range = (tool) => [-5, 5000].map((n) => (sizes.set(tool, n), sizes.of(tool).value));
    expect([range('brush'), range('erase'), range('text')]).toEqual([[1, 60], [5, 100], [10, 96]]);
  });

  it('has none for moving the map and selecting', () => {
    const sizes = createSizes();
    expect([sizes.of('move'), sizes.of('select')]).toEqual([null, null]);
  });
});
