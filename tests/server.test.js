// What went wrong with the server, told apart: the connection, the session or one of its refusals.
import { describe, it, expect } from 'vitest';
import { codeOf, createServer } from '../src/cloud/server.js';

describe('the code of an error', () => {
  it.each([
    ['no connection, in Chrome', { message: 'TypeError: Failed to fetch', status: 0 }, 'offline'],
    ['no connection, in Safari', { message: 'TypeError: Load failed', status: 0 }, 'offline'],
    ['no connection, in Firefox', { message: 'NetworkError when attempting to fetch resource.' }, 'offline'],
    ['a file without connection, in Safari', { name: 'StorageUnknownError', message: 'Load failed' }, 'offline'],
    ['too long', { name: 'TimeoutError', message: 'signal timed out' }, 'offline'],
    ['a server that is down', { message: 'x', status: 503 }, 'offline'],
    ['an ended session', { message: 'JWT expired', code: 'PGRST301', status: 401 }, 'signed_out'],
    ['a limit', { message: 'limit_maps', code: 'P0001', status: 400 }, 'limit_maps'],
    ['anything else', { message: 'x', status: 400 }, 'unknown'],
  ])('%s', (_, error, code) => expect(codeOf(error)).toBe(code));

  it('nothing is asked once the session is not of the account', async () => {
    const server = createServer({ rpc: () => expect.fail('asked') }, 'me', () => false);
    await expect(server.usage()).rejects.toMatchObject({ code: 'signed_out' });
  });
});
