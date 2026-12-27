// Which project the page speaks to, and what changes inside the Windows program.
import { afterEach, describe, expect, it, vi } from 'vitest';

// The module as built with `env` and opened at `address`, in the program or not.
async function load({ env = {}, program = false, address = 'https://page.test/app/' } = {}) {
  vi.resetModules();
  for (const name of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_KEY', 'VITE_PAGE_URL', 'VITE_CHECK_URL', 'VITE_CHECK_KEY']) vi.stubEnv(name, env[name] ?? '');
  vi.stubGlobal('location', new URL(address));
  vi.stubGlobal('chrome', program ? { webview: {} } : undefined);
  return { ...(await import('../src/cloud/config.js')), ...(await import('../src/cloud/messages.js')) };
}
const project = { VITE_SUPABASE_URL: 'https://project.test', VITE_SUPABASE_KEY: 'public', VITE_PAGE_URL: 'https://published.test/' };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('the project of the accounts', () => {
  it('is the same in the program as in the page', async () => {
    expect((await load({ env: project, program: true })).CLOUD).toEqual({ url: 'https://project.test', key: 'public' });
    expect((await load({ env: project })).CLOUD).toEqual({ url: 'https://project.test', key: 'public' });
  });
  it('does not exist in a build without one', async () => {
    expect((await load({ program: true })).CLOUD).toBe(null);
  });
});

describe('the check against robots', () => {
  it('is there only with its address and its key', async () => {
    expect((await load({ env: project })).CHECK).toBe(null);
    const env = { ...project, VITE_CHECK_URL: 'https://check.test/', VITE_CHECK_KEY: '1x' };
    expect((await load({ env })).CHECK).toEqual({ url: 'https://check.test/', key: '1x' });
  });
});

describe('where the links of the emails lead', () => {
  it('to the page that asked for them', async () => {
    expect((await load({ env: project })).RETURN_TO).toBe('https://page.test/app/');
  });
  it('to the published page from the program, whose address is only its own', async () => {
    expect((await load({ env: project, program: true, address: 'https://friends.local/' })).RETURN_TO).toBe('https://published.test/');
  });
});

describe('the texts of the program', () => {
  const said = async (program) => (await load({ env: project, program })).cloudMessage({ code: 'newer_version' });
  it('asks to reload the page, or to get the new program', async () => {
    expect(await said(false)).toContain('Recarga la página');
    expect(await said(true)).toContain('Consigue la versión nueva del programa');
    expect(await said(true)).not.toContain('página');
  });
  it('do not speak of the browser', async () => {
    const blocked = async (program) => (await load({ env: project, program })).cloudMessage({ code: 'storage_blocked' });
    expect(await blocked(false)).toContain('Este navegador');
    expect(await blocked(true)).toContain('este equipo');
    expect(await blocked(true)).not.toContain('navegador');
  });
});
