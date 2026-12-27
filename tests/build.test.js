// What each build holds: the one of tests and the real one, each with its own project and nothing of the other.
import { execSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = mkdtempSync(join(tmpdir(), 'friends-build-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const REAL = {
  VITE_SUPABASE_URL: 'https://real.example.test',
  VITE_SUPABASE_KEY: 'sb_publishable_real',
  VITE_PAGE_URL: 'https://page.example.test/',
  VITE_CHECK_URL: 'https://check.example.test/',
  VITE_CHECK_KEY: '0xreal',
  VITE_OWNER: 'Persona de Prueba',
  VITE_ADDRESS: 'Calle de Prueba 1, Bogotá. Teléfono 000',
  VITE_CONTACT: 'hola@example.test',
  VITE_DATA_PLACE: 'Fráncfort (Alemania)',
};
// Without what the .env files of this computer say.
function build(folder, env, mode = '') {
  const clean = Object.fromEntries(Object.keys(REAL).map((name) => [name, '']));
  execSync(`npx vite build --outDir "${join(root, folder)}" --emptyOutDir --logLevel error ${mode}`, { env: { ...process.env, NODE_ENV: 'production', ...clean, ...env }, stdio: 'pipe' });
}
const read = (...path) => readFileSync(join(root, ...path), 'utf8');

describe('the real page', () => {
  beforeAll(() => build('site', REAL, '--mode production-site'), 60000);

  it('speaks to its project and its check, and to nothing else', () => {
    const page = read('site', 'index.html');
    expect(page).toContain('connect-src https://real.example.test; frame-src https://check.example.test"');
    expect(page).toContain('sb_publishable_real');
    const tests = readFileSync('.env', 'utf8').match(/https:\/\/\w+\.supabase\.co|sb_publishable_\S+/g);
    expect(tests).toHaveLength(2);
    for (const value of tests) expect(page).not.toContain(value);
  });
  it('says who is responsible, also before creating an account', () => {
    for (const file of ['privacidad.html', 'condiciones.html', 'index.html']) expect(read('site', file)).toContain('Persona de Prueba');
  });
  it('brings its texts with whom to write to and where the data is', () => {
    const privacy = read('site', 'privacidad.html');
    expect(privacy).toContain('hola@example.test');
    expect(privacy).toContain('Calle de Prueba 1, Bogotá');
    expect(privacy).toContain('Fráncfort (Alemania)');
    expect(read('site', 'condiciones.html')).toContain('hola@example.test');
    for (const page of ['privacidad', 'condiciones']) expect(read('site', `${page}.html`)).not.toMatch(/\{\{|<script/);
  });
  it('says to the browser what it may do with it', () => {
    const headers = read('site', '_headers');
    for (const line of ["Content-Security-Policy: frame-ancestors 'none'", 'Referrer-Policy: no-referrer', 'Cache-Control: no-cache', 'X-Content-Type-Options: nosniff']) expect(headers).toContain(line);
  });
  it('leaves the check apart, only for the page and the program', () => {
    expect(existsSync(join(root, 'site', 'check'))).toBe(false);
    expect(read('site-check', 'index.html')).toContain('challenges.cloudflare.com');
    expect(read('site-check', '_headers')).toContain('frame-ancestors https://page.example.test https://friends.local');
  });
  it('is not built with something missing, nor with a key that is not public', () => {
    expect(() => build('bad', { ...REAL, VITE_CONTACT: '' }, '--mode production-site')).toThrow(/VITE_CONTACT/);
    expect(() => build('bad', { ...REAL, VITE_SUPABASE_KEY: 'sb_secret_x' }, '--mode production-site')).toThrow(/VITE_SUPABASE_KEY/);
  }, 60000);
});

describe('the page of tests', () => {
  it('says that it is one, and its texts too', () => {
    build('tests', { VITE_SUPABASE_URL: 'https://tests.example.test', VITE_SUPABASE_KEY: 'k', VITE_PAGE_URL: 'https://page.example.test/' });
    expect(read('tests', 'index.html')).toContain('connect-src https://tests.example.test"');
    expect(read('tests', 'privacidad.html')).toContain('en pruebas');
    expect(existsSync(join(root, 'tests', '_headers'))).toBe(false);
  }, 60000);
});
