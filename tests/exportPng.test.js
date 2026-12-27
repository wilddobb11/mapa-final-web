// File names of what is exported.
import { describe, it, expect } from 'vitest';
import { sanitizeFileName } from '../src/ui/exportPng.js';

describe('sanitizeFileName', () => {
  it('removes characters that are invalid in file names', () => {
    expect(sanitizeFileName('a\\b/c:d*e?f"g<h>i|j')).toBe('abcdefghij');
  });
  it('trims surrounding spaces', () => {
    expect(sanitizeFileName('  Rol 1  ')).toBe('Rol 1');
  });
  it('falls back to "mapa" when nothing is left', () => {
    for (const name of ['', '   ', ':?*', '.png', ' .PNG ']) {
      expect(sanitizeFileName(name)).toBe('mapa');
    }
  });
  it('removes a trailing ".png" so the extension is not doubled', () => {
    expect(sanitizeFileName('mapa de rol.png')).toBe('mapa de rol');
    expect(sanitizeFileName('foto.PNG ')).toBe('foto');
    expect(sanitizeFileName('foto.png.png')).toBe('foto');
    expect(sanitizeFileName('foto.png?')).toBe('foto');
  });
  it('drops trailing dots so the extension is not doubled', () => {
    expect(sanitizeFileName('mapa.png.')).toBe('mapa');
    expect(sanitizeFileName('mapa.')).toBe('mapa');
    expect(sanitizeFileName('foto.png. .')).toBe('foto');
    expect(sanitizeFileName('..')).toBe('mapa');
  });
  it('keeps ".png" that is not at the end', () => {
    expect(sanitizeFileName('a.png b')).toBe('a.png b');
  });
});

describe('sanitizeFileName with another extension', () => {
  it('removes a trailing extension so it is not doubled, and keeps others', () => {
    expect(sanitizeFileName('mi rol.json', 'json')).toBe('mi rol');
    expect(sanitizeFileName('mi rol.JSON.json ', 'json')).toBe('mi rol');
    expect(sanitizeFileName('a.png', 'json')).toBe('a.png');
    expect(sanitizeFileName('a/b', 'json')).toBe('ab');
  });
});
