// Which new passwords are refused for being too well known.
import { describe, expect, it } from 'vitest';
import { isCommon } from '../src/cloud/passwords.js';

describe('a new password', () => {
  it.each(['password', '12345678', 'PassWord', 'contraseña', 'Contrasena123', 'constelarol', 'Constelarol2026', 'aaaaaaaaaa'])('%s is refused', (p) => {
    expect(isCommon(p)).toBe(true);
  });
  it('that is the email, or its name, is refused', () => {
    expect(isCommon('ana.garcia', 'Ana.Garcia@example.test')).toBe(true);
    expect(isCommon('ana.garcia@example.test', 'ana.garcia@example.test ')).toBe(true);
  });
  it.each(['una-clave-larga', 'constelarol me gusta', '# The most used', 'tres dados y un mapa'])('%s is accepted', (p) => {
    expect(isCommon(p, 'ana@example.test')).toBe(false);
  });
});
