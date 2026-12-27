// Checks and size of the background images.
import { describe, it, expect } from 'vitest';
import { checkImageFile, fitSize, smallerImage } from '../src/ui/imageImport.js';

describe('background files', () => {
  it('accepts only PNG up to 20 MB', () => {
    expect(checkImageFile({ type: 'image/jpeg', size: 10 })).toBe('El fondo debe ser una imagen PNG.');
    expect(checkImageFile({ type: 'image/png', size: 20 * 1024 * 1024 + 1 })).toBe('La imagen supera los 20 MB.');
    expect(checkImageFile({ type: 'image/png', size: 20 * 1024 * 1024 })).toBeNull();
  });

  it('reduces to 4096 px per side, never enlarges', () => {
    expect(fitSize(8192, 4096)).toEqual([4096, 2048]);
    expect(fitSize(100, 9000)).toEqual([46, 4096]);
    expect(fitSize(100, 50)).toEqual([100, 50]);
    expect(fitSize(100000, 1)).toEqual([4096, 1]);
  });

  it('keeps whichever encoding weighs less', () => {
    const png = 'data:image/png;base64,AAAAAAAA';
    expect(smallerImage(png, 'data:image/webp;base64,AA')).toBe('data:image/webp;base64,AA');
    expect(smallerImage(png, 'data:image/webp;base64,AAAAAAAAAAAAAAAA')).toBe(png);
    expect(smallerImage(png, 'data:image/png;base64,AA')).toBe(png); // a browser that cannot write WebP
  });
});
